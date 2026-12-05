import { Router } from "express";
import {
  buildNewAppliance,
  buildNewHousehold,
  buildNewRoom,
} from "../catalog/build.js";
import catalog from "../catalog/catalog.json" with { type: "json" };
import en from "../catalog/names/en.json" with { type: "json" };
import ro from "../catalog/names/ro.json" with { type: "json" };
import { dueState } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { MAX_OWNED, MAX_ROOMS } from "../db/households.js";
import { requireRole } from "../middleware/roles.js";
import { parseCreateBody, parsePatchBody } from "../validation/households.js";
import {
  parseAddApplianceBody,
  parseCreateRoomBody,
  parseRenameApplianceBody,
  parseRenameRoomBody,
} from "../validation/rooms.js";

const DUE_VALUES = ["overdue", "today", "upcoming"];
const NAMES = { ro: ro.catalog, en: en.catalog };
const TEMPLATE_IDS = catalog.templates.map(({ id }) => id);
const ROOM_TYPES = catalog.roomTypes.map(({ id }) => id);
const CONFLICTS = {
  profile: "Create your profile first (PUT /api/me)",
  limit: `You already own ${MAX_OWNED} households`,
};
const ROOM_CONFLICTS = {
  limit: `A household has at most ${MAX_ROOMS} rooms`,
  chores: "The room still has chores; delete them first or use ?cascade=true",
};
const APPLIANCE_TYPES = catalog.appliances.map(({ id }) => id);
const APPLIANCE_CONFLICTS = {
  exists: "The room already has this appliance",
  chores:
    "The appliance still has chores; delete them first or use ?cascade=true",
};
const NOT_FOUND = { room: "Room not found", appliance: "Appliance not found" };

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
  // Express runs param handlers in path order, so this one runs after requireMember (SEC-5, SEC-9).
  router.param("roomId", (req, res, next, roomId) => {
    if (!ID_PATTERN.test(roomId)) {
      return res.status(404).json({ error: "Room not found" });
    }
    next();
  });
  // Runs after householdId and roomId: a non-catalog type answers 404 before the body is
  // validated and before any read (SEC-9).
  router.param("type", (req, res, next, type) => {
    if (!APPLIANCE_TYPES.includes(type)) {
      return res.status(404).json({ error: NOT_FOUND.appliance });
    }
    next();
  });

  // No :householdId here, so requireMember does not run: any signed-in user with a profile may create.
  router.post("/", async (req, res) => {
    const parsed = parseCreateBody(req.body, TEMPLATE_IDS);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid household", fields: parsed.fields });
    }
    const { locale, ...input } = parsed.value;
    const { uid, name: userName, email } = req.user;
    const result = await householdStore.createHousehold({
      uid,
      // Runs inside the transaction, after the profile read: the default names follow the profile's locale.
      build: (profile) =>
        buildNewHousehold({
          ...input,
          catalog,
          names: NAMES[locale ?? profile.locale] ?? NAMES.ro,
          owner: { uid, name: userName ?? email },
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

  // Any member writes rooms: they are shared household content.
  router.post("/:householdId/rooms", async (req, res) => {
    const parsed = parseCreateRoomBody(req.body, ROOM_TYPES);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid room", fields: parsed.fields });
    }
    const { type, name, locale } = parsed.value;
    const { householdId } = req.params;
    const result = await householdStore.createRoom({
      householdId,
      uid: req.user.uid,
      // Runs inside the transaction: the household's current time zone, the profile's locale.
      build: ({ roomId, timezone, profile }) =>
        buildNewRoom({
          catalog,
          names: NAMES[locale ?? profile?.locale] ?? NAMES.ro,
          roomId,
          type,
          name,
          timezone,
          now: now(),
        }),
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.conflict) {
      return res.status(409).json({ error: ROOM_CONFLICTS[result.conflict] });
    }
    res
      .status(201)
      .location(`/api/households/${householdId}/rooms/${result.room.id}`)
      .json(result.room);
  });

  router.get("/:householdId/rooms/:roomId", async (req, res) => {
    const { householdId, roomId } = req.params;
    const room = await householdStore.getRoom(householdId, roomId);
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    res.json(room);
  });

  router.patch("/:householdId/rooms/:roomId", async (req, res) => {
    const parsed = parseRenameRoomBody(req.body);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid room", fields: parsed.fields });
    }
    const { householdId, roomId } = req.params;
    const room = await householdStore.renameRoom(
      householdId,
      roomId,
      parsed.value.name,
    );
    if (!room) {
      return res.status(404).json({ error: "Room not found" });
    }
    res.json(room);
  });

  router.delete("/:householdId/rooms/:roomId", async (req, res) => {
    const { householdId, roomId } = req.params;
    // Only the exact string cascades; any other value, or a repeated parameter (an array), does not.
    const result = await householdStore.deleteRoom(householdId, roomId, {
      cascade: req.query.cascade === "true",
    });
    if (!result) {
      return res.status(404).json({ error: "Room not found" });
    }
    if (result.conflict) {
      return res.status(409).json({ error: ROOM_CONFLICTS[result.conflict] });
    }
    res.status(204).end();
  });

  // Any member writes appliances, as rooms (D60). An appliance is identified by its catalog type.
  router.post("/:householdId/rooms/:roomId/appliances", async (req, res) => {
    const parsed = parseAddApplianceBody(req.body, APPLIANCE_TYPES);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid appliance", fields: parsed.fields });
    }
    const { type, name, locale } = parsed.value;
    const { householdId, roomId } = req.params;
    const result = await householdStore.addAppliance({
      householdId,
      roomId,
      uid: req.user.uid,
      type,
      // Runs inside the transaction: the household's current time zone, the profile's locale.
      build: ({ room, timezone, profile }) =>
        buildNewAppliance({
          catalog,
          names: NAMES[locale ?? profile?.locale] ?? NAMES.ro,
          room,
          type,
          name,
          timezone,
          now: now(),
        }),
    });
    if (result.missing) {
      return res.status(404).json({ error: NOT_FOUND[result.missing] });
    }
    if (result.conflict) {
      return res
        .status(409)
        .json({ error: APPLIANCE_CONFLICTS[result.conflict] });
    }
    res
      .status(201)
      .location(
        `/api/households/${householdId}/rooms/${roomId}/appliances/${type}`,
      )
      .json(result.room);
  });

  router.patch(
    "/:householdId/rooms/:roomId/appliances/:type",
    async (req, res) => {
      const parsed = parseRenameApplianceBody(req.body);
      if (parsed.fields) {
        return res
          .status(400)
          .json({ error: "Invalid appliance", fields: parsed.fields });
      }
      const { householdId, roomId, type } = req.params;
      const result = await householdStore.renameAppliance(
        householdId,
        roomId,
        type,
        parsed.value.name,
      );
      if (result.missing) {
        return res.status(404).json({ error: NOT_FOUND[result.missing] });
      }
      res.json(result.room);
    },
  );

  router.delete(
    "/:householdId/rooms/:roomId/appliances/:type",
    async (req, res) => {
      const { householdId, roomId, type } = req.params;
      // Only the exact string cascades; any other value, or a repeated parameter (an array), does not.
      const result = await householdStore.deleteAppliance(
        householdId,
        roomId,
        type,
        { cascade: req.query.cascade === "true" },
      );
      if (result.missing) {
        return res.status(404).json({ error: NOT_FOUND[result.missing] });
      }
      if (result.conflict) {
        return res
          .status(409)
          .json({ error: APPLIANCE_CONFLICTS[result.conflict] });
      }
      res.status(204).end();
    },
  );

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
