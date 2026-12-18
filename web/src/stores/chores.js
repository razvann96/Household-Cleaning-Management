import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";

const choresPath = () => `/households/${useHouseholdStore().currentId}/chores`;

// As byNextDueAt in api/src/db/households.js (D28); `?? null` also covers fixtures without the field.
function dueOrder(a, b) {
  const [first, second] = [a.nextDueAt ?? null, b.nextDueAt ?? null];
  if (first === second) {
    return 0;
  }
  if (first === null || second === null) {
    return first === null ? 1 : -1; // never-due last
  }
  return first < second ? -1 : 1; // ISO strings of one format compare as dates
}

export const useChoresStore = defineStore("chores", () => {
  const chores = ref([]);
  const timezone = ref(null); // the household's zone: dates are shown in it (D29)
  const members = ref({}); // uid → { name, role }: the assignee choices
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);
  // Only the newest request writes: load() and reset() bump it, so an older refresh() never lands.
  let latest = 0;

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  // The household request is part of the load: without its time zone the dates would be wrong.
  async function load() {
    latest += 1;
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      return fail(null);
    }
    state.value = "loading";
    try {
      const [choreList, household] = await Promise.all([
        get(`/households/${householdId}/chores`),
        get(`/households/${householdId}`),
      ]);
      chores.value = choreList;
      timezone.value = household.timezone;
      members.value = household.members ?? {};
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      fail(error instanceof ApiError ? error.status : null);
    }
  }

  // After a change elsewhere (the live listeners): only the chore list, not the household (zone,
  // members); never "loading", never rejects, and a failure keeps the list. Only the newest request
  // of a still-loaded store writes.
  async function refresh() {
    const householdId = useHouseholdStore().currentId;
    if (state.value !== "loaded" || !householdId) {
      return; // nothing loaded to keep in step
    }
    const request = ++latest;
    try {
      const answer = await get(`/households/${householdId}/chores`);
      if (request === latest) {
        chores.value = answer;
      }
    } catch {
      // the list on screen stays; the next visit loads again
    }
  }

  // Keeps the API's order (by due date, never-due last).
  function byRoom(roomId) {
    return chores.value.filter((chore) => chore.room?.id === roomId);
  }

  // The API renames the chores' room copies too (DATA-8); this keeps the list in step without a reload.
  function renameRoom(roomId, name) {
    chores.value = chores.value.map((chore) =>
      chore.room?.id === roomId
        ? { ...chore, room: { ...chore.room, name } }
        : chore,
    );
  }

  // The API renames the chores' appliance copies too (D65); this keeps the list in step without a reload.
  function renameAppliance(roomId, type, name) {
    chores.value = chores.value.map((chore) =>
      chore.room?.id === roomId && chore.appliance?.type === type
        ? { ...chore, appliance: { ...chore.appliance, name } }
        : chore,
    );
  }

  // After a room delete: its chores are gone in the API too (cascade).
  function dropRoom(roomId) {
    chores.value = chores.value.filter((chore) => chore.room?.id !== roomId);
  }

  // After an appliance delete: its chores are gone in the API too (cascade, D64).
  function dropAppliance(roomId, type) {
    chores.value = chores.value.filter(
      (chore) => !(chore.room?.id === roomId && chore.appliance?.type === type),
    );
  }

  // The answered chore takes its old copy's place (or joins the end), then moves to its due
  // position: sort is stable, so an edit that keeps the due date keeps the row where it was.
  function place(chore) {
    const known = chores.value.some((old) => old.id === chore.id);
    const next = known
      ? chores.value.map((old) => (old.id === chore.id ? chore : old))
      : [...chores.value, chore];
    chores.value = next.sort(dueOrder);
  }

  // The writes reject with the ApiError and change nothing when the request fails (R7).
  async function create(body) {
    const chore = await post(choresPath(), body);
    place(chore);
    // Called here, not at setup: the two stores import each other.
    useRoomsStore().countChores(chore.room.id, 1); // the Rooms card (R3)
    return chore;
  }

  // An edit can move nextDueAt (D71), so the answer is placed again (R5).
  async function update(id, changes) {
    const chore = await patch(`${choresPath()}/${id}`, changes);
    place(chore);
    return chore;
  }

  // A 404 means the chore is already gone: it counts as deleted (R4). Any other failure
  // rejects with the ApiError and changes nothing (R5). Completions stay in the API (D61).
  async function remove(id) {
    const roomId = chores.value.find((chore) => chore.id === id)?.room?.id;
    try {
      await del(`${choresPath()}/${id}`);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        throw error;
      }
    }
    chores.value = chores.value.filter((chore) => chore.id !== id);
    if (roomId) {
      useRoomsStore().countChores(roomId, -1); // the Rooms card (R3)
    }
  }

  // After a household switch: the previous household's chores never show (R8).
  function reset() {
    latest += 1;
    chores.value = [];
    timezone.value = null;
    members.value = {};
    state.value = "idle";
    errorStatus.value = null;
  }

  return {
    chores,
    timezone,
    members,
    state,
    errorStatus,
    load,
    refresh,
    byRoom,
    create,
    update,
    remove,
    renameRoom,
    renameAppliance,
    dropRoom,
    dropAppliance,
    reset,
  };
});
