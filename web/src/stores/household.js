import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { ApiError, get, patch, post } from "@/api/http.js";

// The member's preferences from a profile answer; absent keys stay absent, so a form gives defaults.
function pickPreferences({ locale, timeBudget, digestTime, away, theme }) {
  return {
    locale,
    ...(timeBudget && { timeBudget }),
    ...(digestTime && { digestTime }),
    ...(away && { away }), // a cleared period is absent from the answer
    ...(theme && { theme }),
  };
}

// The rooms and chores stores import this one, so it never imports them.
export const useHouseholdStore = defineStore("household", () => {
  const householdIds = ref([]);
  const profile = ref(null); // { locale, timeBudget?, digestTime?, away?, theme? } of the loaded profile
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status of a failed load; null for any other failure
  let loadedFor = null; // the uid whose profile is loaded; stores outlive sign-out (KI-auth-web-google-3)
  let pending = null; // a switch to another uid mid-load reuses it; unlikely, and the next call reloads

  // The newest household is the current one until members can choose (household-invites).
  const currentId = computed(() => householdIds.value.at(-1) ?? null);

  async function load(uid) {
    state.value = "loading";
    try {
      const answer = await get("/me");
      householdIds.value = Array.isArray(answer?.householdIds)
        ? answer.householdIds
        : [];
      // Before "loaded": the watches on state read the new profile, never the previous one.
      profile.value = pickPreferences(answer ?? {});
      loadedFor = uid;
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      householdIds.value = []; // a 404 or 500 is a failure, never "no household" (R4)
      profile.value = null;
      errorStatus.value = error instanceof ApiError ? error.status : null;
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

  // Mirrors the API's arrayUnion: a new ID is appended and becomes current (D83); an ID already
  // present stays where it is (D129: no write for a member). An ApiError propagates.
  async function join(token) {
    const { householdId } = await post(
      `/invites/${encodeURIComponent(token)}/accept`,
    );
    if (!householdIds.value.includes(householdId)) {
      householdIds.value = [...householdIds.value, householdId];
    }
    return householdId;
  }

  // Only after the PATCH succeeds; an ApiError propagates and the profile stays as it was. state is
  // left alone, so the profile gate and the language watch in App.vue never see a save.
  async function updateProfile(changes) {
    const answer = await patch("/me", changes);
    profile.value = pickPreferences(answer ?? {});
    return profile.value;
  }

  // At sign-out: the next ensureLoaded reloads even for the same uid, so each sign-in reads the
  // current profile and applies its language. The data stays until then (no flash).
  function forget() {
    loadedFor = null;
  }

  return {
    householdIds,
    profile,
    state,
    errorStatus,
    currentId,
    ensureLoaded,
    create,
    join,
    updateProfile,
    forget,
  };
});
