import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, get } from "@/api/http.js";
import { getHouseholdId } from "@/config.js";

export const useRoomsStore = defineStore("rooms", () => {
  const rooms = ref([]);
  // "idle" until the first load starts, so a page can show loading before it calls load().
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status; null for any other failure

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  async function load() {
    const householdId = getHouseholdId();
    if (!householdId) {
      return fail(null);
    }
    state.value = "loading";
    try {
      rooms.value = await get(`/households/${householdId}/rooms`);
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      fail(error instanceof ApiError ? error.status : null);
    }
  }

  function roomById(id) {
    return rooms.value.find((room) => room.id === id);
  }

  return { rooms, state, errorStatus, load, roomById };
});
