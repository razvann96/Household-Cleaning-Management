import { Router } from "express";
import { buildNewHousehold } from "../catalog/build.js";
import catalog from "../catalog/catalog.json" with { type: "json" };
import en from "../catalog/names/en.json" with { type: "json" };
import ro from "../catalog/names/ro.json" with { type: "json" };
import { dueState } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { MAX_OWNED } from "../db/households.js";
import { requireRole } from "../middleware/roles.js";
import { parseCreateBody, parsePatchBody } from "../validation/households.js";

const DUE_VALUES = ["overdue", "today", "upcoming"];
const NAMES = { ro: ro.catalog, en: en.catalog };
const TEMPLATE_IDS = catalog.templates.map(({ id }) => id);
const CONFLICTS = {
  profile: "Create your profile first (PUT /api/me)",
  limit: `You already own ${MAX_OWNED} households`,
};

// Allow-list before any read: Express decodes %2F, and doc("a/b") would read another path (SEC-9).
// authenticate runs before this router, so every route answers 401, then 404, then 403 (SEC-5).
function requireMember(householdStore) {
  return async (req, res, next, householdId) => {
    const found = ID_PATTERN.test(householdId)
      ? await householdStore.getMemberHousehold(householdId, req.user.uid)
      : null;
    if (!found) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (!found.isMember) {
      return res.status(403).json({ error: "Not a member of this household" });
    }
    res.locals.household = found.household;
    next();
  };
}

export function createHouseholdsRouter({ householdStore, now }) {
  const router = Router();

  router.param("householdId", requireMember(householdStore));

  // No :householdId here, so requireMember does not run: any signed-in user with a profile may create.
  router.post("/", async (req, res) => {
    const parsed = parseCreateBody(req.body, TEMPLATE_IDS);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid household", fields: parsed.fields });
    }
    const { locale, ...input } = parsed.value;
    const { uid, name, email } = req.user;
    const result = await householdStore.createHousehold({
      uid,
      // Runs inside the transaction, after the profile read: the default names follow the profile's locale.
      build: (profile) =>
        buildNewHousehold({
          ...input,
          catalog,
          names: NAMES[locale ?? profile.locale] ?? NAMES.ro,
          owner: { uid, name: name ?? email },
          now: now(),
        }),
    });
    if (result.conflict) {
      return res.status(409).json({ error: CONFLICTS[result.conflict] });
    }
    res
      .status(201)
      .location(`/api/households/${result.household.id}`)
      .json(result.household);
  });

  router.get("/:householdId", (req, res) => {
    res.json(res.locals.household);
  });

  // 401 (authenticate), 404 and 403 (requireMember), 403 (requireRole), then 400.
  router.patch("/:householdId", requireRole("owner"), async (req, res) => {
    const parsed = parsePatchBody(req.body);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid household", fields: parsed.fields });
    }
    const household = await householdStore.updateHousehold(
      req.params.householdId,
      parsed.value,
    );
    if (!household) {
      return res.status(404).json({ error: "Household not found" });
    }
    res.json(household);
  });

  router.get("/:householdId/rooms", async (req, res) => {
    res.json(await householdStore.listRooms(req.params.householdId));
  });

  router.get("/:householdId/rooms/:roomId", async (req, res) => {
    const { householdId, roomId } = req.params;
    const room = ID_PATTERN.test(roomId)
      ? await householdStore.getRoom(householdId, roomId)
      : null;
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    res.json(room);
  });

  router.get("/:householdId/chores", async (req, res) => {
    const { due, roomId } = req.query;
    // A repeated parameter arrives as an array, so only a single string counts.
    if (due !== undefined && !DUE_VALUES.includes(due)) {
      return res.status(400).json({
        error: "Invalid query",
        fields: { due: `Must be one of ${DUE_VALUES.join(", ")}` },
      });
    }
    const { timezone } = res.locals.household;
    const today = now();
    let chores = (await householdStore.listChores(req.params.householdId)).map(
      (chore) => ({
        ...chore,
        // new Date(null) is the epoch, so a never-due chore needs its own guard.
        due:
          chore.nextDueAt === null
            ? null
            : dueState(new Date(chore.nextDueAt), today, timezone),
      }),
    );
    if (typeof roomId === "string") {
      chores = chores.filter((chore) => chore.room?.id === roomId);
    }
    if (due !== undefined) {
      chores = chores.filter((chore) => chore.due === due);
    }
    res.json(chores);
  });

  return router;
}
