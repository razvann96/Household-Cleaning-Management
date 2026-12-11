import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { ApiError, get, patch, post } from "@/api/http.js";

// The member's preferences from a profile answer; absent keys stay absent, so a form gives defaults.
function pickPreferences({
  locale,
  timeBudget,
  digestTime,
  quietHours,
  away,
  theme,
}) {
  return {
    locale,
    ...(timeBudget && { timeBudget }),
    ...(digestTime && { digestTime }),
    ...(quietHours && { quietHours }), // cleared quiet hours are absent from the answer
    ...(away && { away }), // a cleared period is absent from the answer
    ...(theme && { theme }),
  };
}

// The rooms and chores stores import this one, so it never imports them.
export const useHouseholdStore = defineStore("household", () => {
  const householdIds = ref([]);
  const chosenId = ref(null); // the profile's currentHouseholdId; currentId checks it against the list
  const households = ref([]); // [{ id, name, role }] for the switcher; empty until loadHouseholds
  const profile = ref(null); // { locale, timeBudget?, digestTime?, quietHours?, away?, theme? } of the loaded profile
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null); // the ApiError status of a failed load; null for any other failure
  const removedNotice = ref(false); // the user was removed from the household they were viewing
  let loadedFor = null; // the uid whose profile is loaded; stores outlive sign-out (KI-auth-web-google-3)
  let pending = null; // a switch to another uid mid-load reuses it; unlikely, and the next call reloads

  // The API's rule (R4): the chosen household while the list still holds it, else the newest (D83).
  const currentId = computed(() =>
    householdIds.value.includes(chosenId.value)
      ? chosenId.value
      : (householdIds.value.at(-1) ?? null),
  );

  async function load(uid) {
    state.value = "loading";
    try {
      const answer = await get("/me");
      householdIds.value = Array.isArray(answer?.householdIds)
        ? answer.householdIds
        : [];
      chosenId.value = answer?.currentHouseholdId ?? null;
      // Before "loaded": the watches on state read the new profile, never the previous one.
      profile.value = pickPreferences(answer ?? {});
      loadedFor = uid;
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      householdIds.value = []; // a 404 or 500 is a failure, never "no household" (R4)
      chosenId.value = null;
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

  // An ApiError propagates and leaves the list unchanged (R9). The API made it current (R6).
  async function create(body) {
    const household = await post("/households", body);
    householdIds.value = [...householdIds.value, household.id];
    chosenId.value = household.id;
    return household;
  }

  // Mirrors the API's link: a new ID is appended and becomes current (R10); an ID already present
  // stays where it is and changes nothing (D129: no write for a member). An ApiError propagates.
  async function join(token) {
    const { householdId } = await post(
      `/invites/${encodeURIComponent(token)}/accept`,
    );
    if (!householdIds.value.includes(householdId)) {
      householdIds.value = [...householdIds.value, householdId];
      chosenId.value = householdId;
    }
    return householdId;
  }

  // Names and roles for the switcher, shown from two households on (R7). With fewer, the list is
  // emptied without a request, so a previous user's list never shows. A failure leaves the list
  // empty and never rejects, so the switcher stays hidden until the next load.
  async function loadHouseholds() {
    if (householdIds.value.length < 2) {
      households.value = [];
      return;
    }
    try {
      const answer = await get("/households");
      households.value = Array.isArray(answer) ? answer : [];
    } catch {
      households.value = [];
    }
  }

  // Saves the choice in the profile (R8); currentId changes only after the PATCH succeeds, and an
  // ApiError propagates with nothing changed (R9). profile and state are left alone (D84).
  async function select(id) {
    const answer = await patch("/me", { currentHouseholdId: id });
    chosenId.value = answer.currentHouseholdId;
  }

  // Only after the PATCH succeeds; an ApiError propagates and the profile stays as it was. state is
  // left alone, so the profile gate and the language watch in App.vue never see a save.
  async function updateProfile(changes) {
    const answer = await patch("/me", changes);
    profile.value = pickPreferences(answer ?? {});
    return profile.value;
  }

  // After leaving (R4): the API has unlinked the profile, so the local copy drops the ID at once and
  // currentId falls back to the newest remaining household, as the API resolves it (D196). It then
  // applies the profile; a failed read keeps the local removal. Never rejects; state is left alone.
  async function dropHousehold(id) {
    householdIds.value = householdIds.value.filter((known) => known !== id);
    try {
      const answer = await get("/me");
      if (Array.isArray(answer?.householdIds)) {
        householdIds.value = answer.householdIds;
      }
      chosenId.value = answer?.currentHouseholdId ?? null;
    } catch {
      // The local removal stands: currentId is the newest remaining household either way.
    }
  }

  // The app-level notice after a removal (removed-member-redirect R3); closed by the snackbar.
  function showRemovedNotice() {
    removedNotice.value = true;
  }

  function clearRemovedNotice() {
    removedNotice.value = false;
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
    households,
    ensureLoaded,
    create,
    join,
    loadHouseholds,
    select,
    updateProfile,
    dropHousehold,
    removedNotice,
    showRemovedNotice,
    clearRemovedNotice,
    forget,
  };
});
