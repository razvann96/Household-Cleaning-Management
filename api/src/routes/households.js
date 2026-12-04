import { Router } from "express";
import { dueState } from "../dates.js";

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DUE_VALUES = ["overdue", "today", "upcoming"];

// TODO(TD-read-api-1): add authenticate and requireMember (auth-api); the routes are open until then.
export function createHouseholdsRouter({ householdStore, now }) {
  const router = Router();

  // Allow-list before any read: Express decodes %2F, and doc("a/b") would read another path (SEC-9).
  // Every route therefore answers an unknown household with 404 before anything else.
  router.param("householdId", async (req, res, next, householdId) => {
    const household = ID_PATTERN.test(householdId)
      ? await householdStore.getHousehold(householdId)
      : null;
    if (!household) {
      return res.status(404).json({ error: "Household not found" });
    }
    res.locals.household = household;
    next();
  });

  router.get("/:householdId", (req, res) => {
    res.json(res.locals.household);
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
