import express, { Router } from "express";
import {
  buildChoreChanges,
  buildNewAppliance,
  buildNewChore,
  buildNewHousehold,
  buildNewRoom,
  templateIds,
} from "../catalog/build.js";
import catalog from "../catalog/catalog.json" with { type: "json" };
import en from "../catalog/names/en.json" with { type: "json" };
import ro from "../catalog/names/ro.json" with { type: "json" };
import { projectDue, withDay } from "../calendar.js";
import { buildCompletion, buildRoomCompletions } from "../completions.js";
import { addDays, dayKey, startOfDay } from "../dates.js";
import { ID_PATTERN } from "../db/firestore.js";
import { MAX_CHORES, MAX_OWNED, MAX_ROOMS } from "../db/households.js";
import { MAX_INVITES } from "../db/invites.js";
import { createToken } from "../invites.js";
import { requireRole } from "../middleware/roles.js";
import { loadTodayPlan, withDue } from "../todayPlan.js";
import { parseCalendarQuery } from "../validation/calendar.js";
import {
  isDay,
  parseCreateChoreBody,
  parsePatchChoreBody,
} from "../validation/chores.js";
import {
  parseCompletionBody,
  parseRoomCompletionBody,
} from "../validation/completions.js";
import { encodeCursor, parseHistoryQuery } from "../validation/history.js";
import { parseCreateBody, parsePatchBody } from "../validation/households.js";
import {
  MAX_PHOTO_BYTES,
  PHOTO_TYPES,
  parsePhoto,
} from "../validation/photos.js";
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
// Exported for the invites router, so the profile message has one source.
export const CONFLICTS = {
  profile: "Create your profile first (PUT /api/me)",
  limit: `You already own ${MAX_OWNED} households`,
};
const CHORE_LIMIT = `A household has at most ${MAX_CHORES} chores`;
const ROOM_CONFLICTS = {
  limit: `A household has at most ${MAX_ROOMS} rooms`,
  chores: "The room still has chores; delete them first or use ?cascade=true",
  choreLimit: CHORE_LIMIT,
};
const APPLIANCE_TYPES = catalog.appliances.map(({ id }) => id);
const APPLIANCE_CONFLICTS = {
  exists: "The room already has this appliance",
  chores:
    "The appliance still has chores; delete them first or use ?cascade=true",
  choreLimit: CHORE_LIMIT,
};
const NOT_FOUND = { room: "Room not found", appliance: "Appliance not found" };
const ACTIONS = catalog.actions.map(({ id }) => id);
// References in a chore body, checked in the transaction: 400 on the field, not 404 (R7).
const REFERENCE_ERRORS = {
  roomId: "Room not found in this household",
  applianceType: "The room has no such appliance",
};
const PHOTO_PATH =
  "/:householdId/chores/:choreId/completions/:completionId/photo";
const PHOTO_NOT_FOUND = {
  completion: "Completion not found",
  photo: "Photo not found",
};
// Mounted on the PUT route only, so it runs after the param handlers: a 401, 403 or 404 never
// reads the body (SEC-5). A body of another type is not read: req.body stays undefined and
// parsePhoto answers 400. Over the limit: 413 from errorHandler.
const parseImage = express.raw({ type: PHOTO_TYPES, limit: MAX_PHOTO_BYTES });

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

export function createHouseholdsRouter({
  householdStore,
  userStore,
  inviteStore,
  photoStore,
  now,
}) {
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
  // Runs after requireMember, like roomId (SEC-5, SEC-9).
  router.param("choreId", (req, res, next, choreId) => {
    if (!ID_PATTERN.test(choreId)) {
      return res.status(404).json({ error: "Chore not found" });
    }
    next();
  });
  // Runs after choreId, which passed ID_PATTERN: a completion ID is `<choreId>--<YYYY-MM-DD>` (D73),
  // so another chore's completion or a malformed ID answers 404 before any read (R7, SEC-9).
  router.param("completionId", (req, res, next, completionId) => {
    const day = completionId.slice(-10);
    if (!isDay(day) || completionId !== `${req.params.choreId}--${day}`) {
      return res.status(404).json({ error: "Completion not found" });
    }
    next();
  });

  // Runs after requireMember, like roomId (SEC-5, SEC-9).
  router.param("inviteId", (req, res, next, inviteId) => {
    if (!ID_PATTERN.test(inviteId)) {
      return res.status(404).json({ error: "Invite not found" });
    }
    next();
  });

  // No :householdId here, so requireMember does not run: only the IDs of the caller's own profile
  // are read, and each household must still list the caller (R1, R2, SEC-5).
  router.get("/", async (req, res) => {
    const { uid } = req.user;
    const profile = await userStore.getProfile(uid);
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }
    res.json(
      await householdStore.listMemberHouseholds(uid, profile.householdIds),
    );
  });

  // No :householdId here, so requireMember does not run: any signed-in user with a profile may create.
  router.post("/", async (req, res) => {
    const parsed = parseCreateBody(req.body, TEMPLATE_IDS, (id) =>
      templateIds(
        catalog.templates.find((template) => template.id === id),
        catalog,
        NAMES.ro,
      ),
    );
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
    const result = await householdStore.updateHousehold(
      req.params.householdId,
      parsed.value,
      req.user.uid,
    );
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    // The owner check again, on the transaction's snapshot: ownership may have moved since requireRole.
    if (result.forbidden) {
      return res
        .status(403)
        .json({ error: "Only the household owner can do this" });
    }
    if (result.notMember) {
      return res.status(400).json({
        error: "Invalid household",
        fields: { ownerId: "Must be a member of this household" },
      });
    }
    res.json(result.household);
  });

  // Only the owner manages invite links. No body is read. The token is returned once, here; the
  // store keeps only its hash. Location is the DELETE address: there is no GET for one invite.
  router.post(
    "/:householdId/invites",
    requireRole("owner"),
    async (req, res) => {
      const { householdId } = req.params;
      const { uid } = req.user;
      const { token, tokenHash } = createToken();
      const result = await inviteStore.createInvite({
        householdId,
        createdBy: { uid, name: res.locals.household.members[uid].name },
        tokenHash,
        now: now(),
      });
      if (result.conflict) {
        return res.status(409).json({
          error: `A household has at most ${MAX_INVITES} active invites`,
        });
      }
      const { id, expiresAt } = result.invite;
      res
        .status(201)
        .location(`/api/households/${householdId}/invites/${id}`)
        .json({ id, token, expiresAt });
    },
  );

  router.get(
    "/:householdId/invites",
    requireRole("owner"),
    async (req, res) => {
      res.json(await inviteStore.listInvites(req.params.householdId, now()));
    },
  );

  router.delete(
    "/:householdId/invites/:inviteId",
    requireRole("owner"),
    async (req, res) => {
      const { householdId, inviteId } = req.params;
      if (!(await inviteStore.deleteInvite(householdId, inviteId))) {
        return res.status(404).json({ error: "Invite not found" });
      }
      res.status(204).end();
    },
  );

  // A member leaves (their own uid) or the owner removes another member. 401 (authenticate), 404 and
  // 403 (requireMember), 403 (not the owner), 404 (member), 409 (sole member), all on the transaction's
  // snapshot. No router.param for memberId: its 404 would answer before that 403 (D44). memberId is
  // not allow-listed (SEC-9): removeMember checks memberIds.includes before the uid becomes a path or
  // a document ID, so its profile read must stay after that check.
  router.delete("/:householdId/members/:memberId", async (req, res) => {
    const result = await householdStore.removeMember(req.params.householdId, {
      uid: req.params.memberId,
      by: req.user.uid,
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.forbidden) {
      return res
        .status(403)
        .json({ error: "Only the household owner can do this" });
    }
    if (result.notMember) {
      return res.status(404).json({ error: "Member not found" });
    }
    if (result.conflict) {
      return res
        .status(409)
        .json({ error: "The only member cannot leave the household" });
    }
    res.status(204).end();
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

  // Any member completes a room for today (D60); `by` is always the caller. Validation before any
  // read (API-5). 201 without Location: several completions, each with its ID in the body; 200 when
  // every chore was already completed today, so nothing was created.
  router.post("/:householdId/rooms/:roomId/completions", async (req, res) => {
    const parsed = parseRoomCompletionBody(req.body);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid completion", fields: parsed.fields });
    }
    const { timezone, members } = res.locals.household;
    // Once: the build can run again on a transaction retry, and every completion shares one instant.
    const at = now();
    const day = dayKey(at, timezone);
    const { uid } = req.user;
    const by = { uid, name: members[uid].name };
    const { chores: entries, minutes } = parsed.value;
    const { householdId, roomId } = req.params;
    const result = await householdStore.createRoomCompletions({
      householdId,
      roomId,
      day,
      choreIds: entries.map(({ id }) => id),
      build: ({ chores, timezone: zone }) =>
        buildRoomCompletions({
          entries,
          minutes,
          chores,
          by,
          day,
          timezone: zone,
          now: at,
        }),
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.missing) {
      return res.status(404).json({ error: NOT_FOUND.room });
    }
    if (result.invalid) {
      // The IDs passed ID_PATTERN, so they are safe to echo.
      return res.status(400).json({
        error: "Invalid completion",
        fields: {
          chores: `Not chores of this room: ${result.invalid.join(", ")}`,
        },
      });
    }
    res.status(result.completions.length > 0 ? 201 : 200).json({
      completions: result.completions,
      chores: result.chores.map((chore) => withDue(chore, at, timezone)),
      skipped: result.skipped,
    });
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
      (chore) => withDue(chore, today, timezone),
    );
    if (typeof roomId === "string") {
      chores = chores.filter((chore) => chore.room?.id === roomId);
    }
    if (due !== undefined) {
      chores = chores.filter((chore) => chore.due === due);
    }
    res.json(chores);
  });

  // The caller's plan for the household's today; a member without a profile gets the default budget.
  router.get("/:householdId/plan/today", async (req, res) => {
    const { timezone } = res.locals.household;
    res.json(
      await loadTodayPlan({
        householdStore,
        userStore,
        householdId: req.params.householdId,
        timezone,
        uid: req.user.uid,
        at: now(),
      }),
    );
  });

  // The household's calendar over [from, to]: due days from today on, completions up to today (R1).
  // The query is checked before any chore or completion is read; requireMember has read only the
  // household, whose zone gives today (SEC-9).
  router.get("/:householdId/calendar", async (req, res) => {
    const { timezone } = res.locals.household;
    const today = dayKey(now(), timezone); // one instant for the whole answer
    const parsed = parseCalendarQuery(req.query, today);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid query", fields: parsed.fields });
    }
    const { from, to } = parsed.value;
    const { householdId } = req.params;
    const lastDone = to < today ? to : today;
    // Each read runs only when its part of the range exists; windows end at the next local midnight.
    const [chores, completions] = await Promise.all([
      to >= today ? householdStore.listChores(householdId) : [],
      from <= lastDone
        ? householdStore.listCompletionsBetween(
            householdId,
            startOfDay(from, timezone),
            startOfDay(addDays(lastDone, 1), timezone),
          )
        : [],
    ]);
    res.json({
      from,
      to,
      timezone,
      today,
      due: projectDue({ chores, from, to, today, timezone }),
      done: withDay(completions, timezone),
    });
  });

  // Any member writes chores, as rooms and appliances (D60).
  router.post("/:householdId/chores", async (req, res) => {
    const { timezone, members } = res.locals.household;
    const parsed = parseCreateChoreBody(req.body, {
      actions: ACTIONS,
      applianceTypes: APPLIANCE_TYPES,
      members,
      today: dayKey(now(), timezone),
    });
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid chore", fields: parsed.fields });
    }
    const { roomId, applianceType, ...input } = parsed.value;
    const { householdId } = req.params;
    const result = await householdStore.createChore({
      householdId,
      roomId,
      applianceType,
      // Runs inside the transaction: today is recomputed in the household's current time zone.
      build: ({ room, appliance, timezone: zone }) =>
        buildNewChore({
          input,
          room,
          appliance,
          timezone: zone,
          today: dayKey(now(), zone),
        }),
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.missing) {
      return res.status(400).json({
        error: "Invalid chore",
        fields: { [result.missing]: REFERENCE_ERRORS[result.missing] },
      });
    }
    if (result.conflict) {
      return res.status(409).json({ error: CHORE_LIMIT });
    }
    res
      .status(201)
      .location(`/api/households/${householdId}/chores/${result.chore.id}`)
      .json(withDue(result.chore, now(), timezone));
  });

  // Any member, as the other chore writes (D60). Validation before any read (API-5).
  router.patch("/:householdId/chores/:choreId", async (req, res) => {
    const { timezone, members } = res.locals.household;
    const parsed = parsePatchChoreBody(req.body, {
      actions: ACTIONS,
      applianceTypes: APPLIANCE_TYPES,
      members,
      today: dayKey(now(), timezone),
    });
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid chore", fields: parsed.fields });
    }
    const { roomId, applianceType, ...input } = parsed.value;
    const { householdId, choreId } = req.params;
    const result = await householdStore.updateChore({
      householdId,
      choreId,
      roomId,
      applianceType,
      // Runs inside the transaction: today is recomputed in the household's current time zone.
      build: ({ stored, timezone: zone }) =>
        buildChoreChanges({
          input,
          stored,
          timezone: zone,
          today: dayKey(now(), zone),
        }),
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.missing === "chore") {
      return res.status(404).json({ error: "Chore not found" });
    }
    if (result.missing) {
      return res.status(400).json({
        error: "Invalid chore",
        fields: { [result.missing]: REFERENCE_ERRORS[result.missing] },
      });
    }
    if (result.fields) {
      return res
        .status(400)
        .json({ error: "Invalid chore", fields: result.fields });
    }
    res.json(withDue(result.chore, now(), timezone));
  });

  router.delete("/:householdId/chores/:choreId", async (req, res) => {
    const { householdId, choreId } = req.params;
    if (!(await householdStore.deleteChore(householdId, choreId))) {
      return res.status(404).json({ error: "Chore not found" });
    }
    res.status(204).end();
  });

  // Any member completes any chore, assigned or not (scope constraint); `by` is always the caller.
  // Validation before any read (API-5). The day keys come from the time zone requireMember read.
  router.post("/:householdId/chores/:choreId/completions", async (req, res) => {
    const { timezone, members } = res.locals.household;
    const parsed = parseCompletionBody(req.body, {
      today: dayKey(now(), timezone),
    });
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid completion", fields: parsed.fields });
    }
    const { householdId, choreId } = req.params;
    const { uid } = req.user;
    const by = { uid, name: members[uid].name };
    const result = await householdStore.createCompletion({
      householdId,
      choreId,
      day: parsed.value.on,
      // Runs inside the transaction, with the household's current time zone.
      build: ({ chore, timezone: zone }) =>
        buildCompletion({
          input: parsed.value,
          chore,
          by,
          timezone: zone,
          now: now(),
        }),
    });
    if (!result) {
      return res.status(404).json({ error: "Household not found" });
    }
    if (result.missing) {
      return res.status(404).json({ error: "Chore not found" });
    }
    if (result.conflict) {
      return res
        .status(409)
        .json({ error: "The chore already has a completion on that day" });
    }
    res
      .status(201)
      .location(
        `/api/households/${householdId}/chores/${choreId}/completions/${result.completion.id}`,
      )
      .json({
        completion: result.completion,
        chore: withDue(result.chore, now(), timezone),
      });
  });

  // The household's completions, newest first, a page at a time (R1-R3). The query is validated
  // before any completion is read; requireMember has read only the household (SEC-9).
  router.get("/:householdId/completions", async (req, res) => {
    const parsed = parseHistoryQuery(req.query);
    if (parsed.fields) {
      return res
        .status(400)
        .json({ error: "Invalid query", fields: parsed.fields });
    }
    const { completions, hasMore } = await householdStore.listCompletions(
      req.params.householdId,
      parsed.value,
    );
    res.json({
      completions,
      next: hasMore ? encodeCursor(completions.at(-1)) : null,
    });
  });

  // The address in the POST's Location; the param handlers checked both IDs before this read.
  router.get(
    "/:householdId/chores/:choreId/completions/:completionId",
    async (req, res) => {
      const { householdId, completionId } = req.params;
      const completion = await householdStore.getCompletion(
        householdId,
        completionId,
      );
      if (!completion) {
        return res.status(404).json({ error: "Completion not found" });
      }
      res.json(completion);
    },
  );

  // Any member undoes any completion, of any age (scope decision): the store restores the chore's
  // schedule only when nothing has moved it since. No body is read.
  router.delete(
    "/:householdId/chores/:choreId/completions/:completionId",
    async (req, res) => {
      const { householdId, choreId, completionId } = req.params;
      const result = await householdStore.deleteCompletion({
        householdId,
        choreId,
        completionId,
      });
      if (!result) {
        return res.status(404).json({ error: "Household not found" });
      }
      if (result.missing) {
        return res.status(404).json({ error: "Completion not found" });
      }
      // Only when the completion had a photo, so an undo without one never needs the bucket (R8).
      if (result.photo) {
        await photoStore.remove(householdId, completionId);
      }
      res.status(204).end();
    },
  );

  // Any member adds or replaces any completion's photo, as undo (D78). The bytes are checked
  // before any read (API-5, R3); the object is written before the metadata, so a failure leaves at
  // most an unreferenced object, which the next PUT overwrites.
  // The bytes are stored as sent: the web app re-encodes a photo before upload, which drops its
  // EXIF metadata (a GPS location); another client's photo keeps whatever it carries.
  router.put(PHOTO_PATH, parseImage, async (req, res) => {
    const parsed = parsePhoto(req.is(PHOTO_TYPES), req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }
    const { householdId, completionId } = req.params;
    if (!(await householdStore.getCompletion(householdId, completionId))) {
      return res.status(404).json({ error: PHOTO_NOT_FOUND.completion });
    }
    await photoStore.save(
      householdId,
      completionId,
      req.body,
      parsed.value.contentType,
    );
    const result = await householdStore.setCompletionPhoto(
      householdId,
      completionId,
      { ...parsed.value, uploadedAt: now() },
    );
    if (result.missing) {
      // Undone between the read and the update: the object must not outlive its completion.
      await photoStore.remove(householdId, completionId);
      return res.status(404).json({ error: PHOTO_NOT_FOUND.completion });
    }
    res.json(result.completion);
  });

  // The bytes go through the API, with the same checks as every route (R5); helmet sets nosniff.
  router.get(PHOTO_PATH, async (req, res) => {
    const { householdId, completionId } = req.params;
    const completion = await householdStore.getCompletion(
      householdId,
      completionId,
    );
    if (!completion) {
      return res.status(404).json({ error: PHOTO_NOT_FOUND.completion });
    }
    const photo = completion.photo
      ? await photoStore.read(householdId, completionId)
      : null;
    if (!photo) {
      return res.status(404).json({ error: PHOTO_NOT_FOUND.photo });
    }
    res
      .set({ "Content-Type": photo.contentType, "Cache-Control": "private" })
      .send(photo.bytes);
  });

  // The field first, so a failed object delete leaves only an object no completion points to,
  // which the next PUT overwrites (R6).
  router.delete(PHOTO_PATH, async (req, res) => {
    const { householdId, completionId } = req.params;
    const result = await householdStore.setCompletionPhoto(
      householdId,
      completionId,
      null,
    );
    if (result.missing) {
      return res.status(404).json({ error: PHOTO_NOT_FOUND[result.missing] });
    }
    await photoStore.remove(householdId, completionId);
    res.status(204).end();
  });

  return router;
}
