import { defineStore } from "pinia";
import { ref } from "vue";
import { ApiError, get } from "@/api/http.js";
import { useHouseholdStore } from "@/stores/household.js";

// The household's calendar for one range (R1). Only the answer lives here: the view, the focused day
// and Mine belong to the page, so Mine is off on each visit (R6).
export const useCalendarStore = defineStore("calendar", () => {
  const answer = ref(null); // { from, to, timezone, today, due, done }; null until loaded
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);
  // An answer to an older load() is dropped: a quick Next, Next must not show the first month (R7).
  let generation = 0;

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  async function load(from, to) {
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      return fail(null);
    }
    const current = ++generation;
    state.value = "loading";
    try {
      const calendar = await get(
        `/households/${householdId}/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      if (current !== generation) {
        return;
      }
      answer.value = calendar;
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      if (current === generation) {
        fail(error instanceof ApiError ? error.status : null);
      }
    }
  }

  return { answer, state, errorStatus, load };
});
