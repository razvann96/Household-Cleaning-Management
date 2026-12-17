import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, del, get, post } from "@/api/http.js";
import { useHouseholdStore } from "@/stores/household.js";

const householdPath = () => `/households/${useHouseholdStore().currentId}`;

// Today's plan of the signed-in member; the API ranks and packs it (D80–D82).
export const usePlanStore = defineStore("plan", () => {
  const plan = ref(null); // { day, budget, used, left, chores, later, away?, freshness }
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);
  const pending = ref([]); // IDs of the chores whose POST is running

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  // Only the newest request writes the plan: a GET started before a later write answers too old.
  let latest = 0;
  async function fetchPlan() {
    const request = ++latest;
    const answer = await get(`${householdPath()}/plan/today`);
    if (request === latest) {
      plan.value = answer;
    }
  }

  // Called on every visit, with loading first, so a household switch needs no reset.
  async function load() {
    if (!useHouseholdStore().currentId) {
      return fail(null);
    }
    state.value = "loading";
    try {
      await fetchPlan();
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      fail(error instanceof ApiError ? error.status : null);
    }
  }

  // After a write, here or elsewhere (the live listeners, R6): keeps the page mounted and never
  // rejects, so callers need not await it.
  // A failure keeps the locally trimmed plan; the next visit loads again.
  async function refresh() {
    try {
      await fetchPlan();
    } catch {
      // nothing to show: the plan on screen is still right for the chores done here
    }
  }

  function drop(id) {
    if (!plan.value) {
      return;
    }
    const others = (chore) => chore.id !== id;
    plan.value = {
      ...plan.value,
      chores: plan.value.chores.filter(others),
      later: plan.value.later.filter(others),
    };
  }

  const isPending = (id) => pending.value.includes(id);

  // Resolves with the completion; null when the chore's POST is already running (R9).
  // The row stays while the POST runs and on failure (R7), and leaves on success (R5).
  // `body` carries the state (done, partial, skipped, postponed) and a past `on`: one path for all (D102).
  async function complete(chore, body = { status: "done" }) {
    if (isPending(chore.id)) {
      return null;
    }
    pending.value = [...pending.value, chore.id];
    try {
      const { completion } = await post(
        `${householdPath()}/chores/${chore.id}/completions`,
        body,
      );
      drop(chore.id);
      refresh(); // not awaited: the Undo shows at once
      return completion;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        refresh(); // done elsewhere today: the plan on screen is out of date (R7)
      }
      throw error;
    } finally {
      pending.value = pending.value.filter((id) => id !== chore.id);
    }
  }

  const roomPending = ref(false);

  // One room request at a time (R7): null while one is running. The answered chores leave at once (D102).
  // A failed POST rejects with the ApiError and changes nothing (R10).
  async function completeRoom(roomId, body) {
    if (roomPending.value) {
      return null;
    }
    roomPending.value = true;
    try {
      const answer = await post(
        `${householdPath()}/rooms/${roomId}/completions`,
        body,
      );
      answer.completions.forEach(({ chore }) => drop(chore.id));
      refresh(); // not awaited, as in complete()
      return answer;
    } finally {
      roomPending.value = false;
    }
  }

  // A 404 means the completion is already gone: it counts as undone (R8).
  async function remove(completion) {
    try {
      await del(
        `${householdPath()}/chores/${completion.chore.id}/completions/${completion.id}`,
      );
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
  }

  async function undo(completion) {
    await remove(completion);
    await refresh();
  }

  // Sequential: every DELETE is a transaction on the same month's stats document, so parallel
  // ones would contend. A failure does not stop the rest (R9); one refresh, then one rejection.
  async function undoAll(completions) {
    let failed = false;
    for (const completion of completions) {
      await remove(completion).catch(() => {
        failed = true;
      });
    }
    await refresh();
    if (failed) {
      throw new Error("Some completions could not be undone");
    }
  }

  return {
    plan,
    state,
    errorStatus,
    roomPending,
    load,
    refresh,
    complete,
    completeRoom,
    undo,
    undoAll,
    isPending,
  };
});
