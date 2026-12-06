import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { get, post } from "@/api/http.js";

// The rooms and chores stores import this one, so it never imports them.
export const useHouseholdStore = defineStore("household", () => {
  const householdIds = ref([]);
  const state = ref("idle"); // idle | loading | loaded | error
  let loadedFor = null; // the uid whose profile is loaded; stores outlive sign-out (KI-auth-web-google-3)
  let pending = null; // a switch to another uid mid-load reuses it; unlikely, and the next call reloads

  // The newest household is the current one until members can choose (household-invites).
  const currentId = computed(() => householdIds.value.at(-1) ?? null);

  async function load(uid) {
    state.value = "loading";
    try {
      const profile = await get("/me");
      householdIds.value = Array.isArray(profile?.householdIds)
        ? profile.householdIds
        : [];
      loadedFor = uid;
      state.value = "loaded";
    } catch {
      householdIds.value = []; // a 404 or 500 is a failure, never "no household" (R4)
      state.value = "error";
    }
  }

  // Once per uid; a failed load runs again at the next call (R1, R4). Shares one in-flight promise.
  function ensureLoaded(uid) {
    if (state.value === "loaded" && loadedFor === uid) {
      return Promise.resolve();
    }
    pending ??= load(uid).finally(() => {
      pending = null;
    });
    return pending;
  }

  // An ApiError propagates and leaves the list unchanged (R9).
  async function create(body) {
    const household = await post("/households", body);
    householdIds.value = [...householdIds.value, household.id];
    return household;
  }

  return { householdIds, state, currentId, ensureLoaded, create };
});
