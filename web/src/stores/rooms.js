import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";

const roomsPath = () => `/households/${useHouseholdStore().currentId}/rooms`;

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
    const householdId = useHouseholdStore().currentId;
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

  // The writes reject with the ApiError and change nothing when the request fails.
  async function create({ type, name, locale }) {
    const room = await post(roomsPath(), { type, name, locale });
    rooms.value = [...rooms.value, room];
    return room;
  }

  async function rename(id, name) {
    const room = await patch(`${roomsPath()}/${id}`, { name });
    // The answer is the full room, so the appliances stay.
    rooms.value = rooms.value.map((old) => (old.id === id ? room : old));
    useChoresStore().renameRoom(id, room.name);
    return room;
  }

  async function remove(id, { cascade }) {
    await del(`${roomsPath()}/${id}${cascade ? "?cascade=true" : ""}`);
    rooms.value = rooms.value.filter((room) => room.id !== id);
    useChoresStore().dropRoom(id);
  }

  // After a household switch: the previous household's rooms never show (R8).
  function reset() {
    rooms.value = [];
    state.value = "idle";
    errorStatus.value = null;
  }

  return {
    rooms,
    state,
    errorStatus,
    load,
    roomById,
    create,
    rename,
    remove,
    reset,
  };
});
