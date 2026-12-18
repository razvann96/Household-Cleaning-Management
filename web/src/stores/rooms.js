import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";

const roomsPath = () => `/households/${useHouseholdStore().currentId}/rooms`;
const appliancesPath = (roomId) => `${roomsPath()}/${roomId}/appliances`;

export const useRoomsStore = defineStore("rooms", () => {
  const rooms = ref([]);
  // "idle" until the first load starts, so a page can show loading before it calls load().
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status; null for any other failure
  // Only the newest request writes: load() and reset() bump it, so an older refresh() never lands.
  let latest = 0;

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  async function load() {
    latest += 1;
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

  // After a change elsewhere (the live listeners): never "loading", never rejects; a failure keeps
  // the list (KI-realtime-today-2). Only the newest request of a still-loaded store writes.
  async function refresh() {
    const householdId = useHouseholdStore().currentId;
    if (state.value !== "loaded" || !householdId) {
      return; // nothing loaded to keep in step (on Rooms, the chores may have failed)
    }
    const request = ++latest;
    try {
      const answer = await get(`/households/${householdId}/rooms`);
      if (request === latest) {
        rooms.value = answer;
      }
    } catch {
      // the list on screen stays; the next visit loads again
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

  function replaceRoom(room) {
    rooms.value = rooms.value.map((old) => (old.id === room.id ? room : old));
  }

  // After a chore write: the Rooms card shows the count without a reload.
  function countChores(roomId, delta) {
    rooms.value = rooms.value.map((room) =>
      room.id === roomId
        ? { ...room, choreCount: (room.choreCount ?? 0) + delta }
        : room,
    );
  }

  async function rename(id, name) {
    const room = await patch(`${roomsPath()}/${id}`, { name });
    // The answer is the full room, so the appliances stay.
    replaceRoom(room);
    useChoresStore().renameRoom(id, room.name);
    return room;
  }

  async function addAppliance(roomId, { type, name, locale }) {
    const room = await post(appliancesPath(roomId), { type, name, locale });
    replaceRoom(room); // the answer is the whole room
    await useChoresStore().load(); // the API added the appliance's catalog chores (D65)
    return room;
  }

  async function renameAppliance(roomId, type, name) {
    const room = await patch(`${appliancesPath(roomId)}/${type}`, { name });
    replaceRoom(room);
    // The stored name, as rename() uses room.name; the answer always holds the appliance.
    const saved = room.appliances.find((item) => item.type === type).name;
    useChoresStore().renameAppliance(roomId, type, saved);
    return room;
  }

  // The answer is 204 without a body, so the room is rebuilt here; a map, as remove filters,
  // so a room gone meanwhile (household switch) cannot throw after a successful delete.
  async function removeAppliance(roomId, type, { cascade }) {
    await del(
      `${appliancesPath(roomId)}/${type}${cascade ? "?cascade=true" : ""}`,
    );
    rooms.value = rooms.value.map((room) =>
      room.id === roomId
        ? {
            ...room,
            appliances: room.appliances.filter((item) => item.type !== type),
          }
        : room,
    );
    useChoresStore().dropAppliance(roomId, type);
  }

  async function remove(id, { cascade }) {
    await del(`${roomsPath()}/${id}${cascade ? "?cascade=true" : ""}`);
    rooms.value = rooms.value.filter((room) => room.id !== id);
    useChoresStore().dropRoom(id);
  }

  // After a household switch: the previous household's rooms never show (R8).
  function reset() {
    latest += 1;
    rooms.value = [];
    state.value = "idle";
    errorStatus.value = null;
  }

  return {
    rooms,
    state,
    errorStatus,
    load,
    refresh,
    roomById,
    countChores,
    create,
    rename,
    remove,
    addAppliance,
    renameAppliance,
    removeAppliance,
    reset,
  };
});
