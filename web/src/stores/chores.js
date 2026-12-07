import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, get } from "@/api/http.js";
import { useHouseholdStore } from "@/stores/household.js";

export const useChoresStore = defineStore("chores", () => {
  const chores = ref([]);
  const timezone = ref(null); // the household's zone: dates are shown in it (D29)
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  // The household request is part of the load: without its time zone the dates would be wrong.
  async function load() {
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
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      fail(error instanceof ApiError ? error.status : null);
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

  // After a household switch: the previous household's chores never show (R8).
  function reset() {
    chores.value = [];
    timezone.value = null;
    state.value = "idle";
    errorStatus.value = null;
  }

  return {
    chores,
    timezone,
    state,
    errorStatus,
    load,
    byRoom,
    renameRoom,
    renameAppliance,
    dropRoom,
    dropAppliance,
    reset,
  };
});
