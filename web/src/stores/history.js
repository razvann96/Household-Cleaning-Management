import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { ApiError, get } from "@/api/http.js";
import { todayIn } from "@/days.js";
import { useHouseholdStore } from "@/stores/household.js";

// The household's completions, newest first, a page at a time (R8, R9).
export const useHistoryStore = defineStore("history", () => {
  const completions = ref([]);
  const next = ref(null); // the cursor of the next page; null after the last one
  const timezone = ref(null); // the household's zone: days and times are shown in it (D29)
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);
  // A page that answers after a new load() belongs to the old list and is dropped.
  let generation = 0;

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  // Called on every visit, so a household switch needs no reset. The household request is part of
  // the load: without its time zone the days would be wrong.
  async function load() {
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      return fail(null);
    }
    const current = ++generation;
    state.value = "loading";
    try {
      const [page, household] = await Promise.all([
        get(`/households/${householdId}/completions`),
        get(`/households/${householdId}`),
      ]);
      if (current !== generation) {
        return;
      }
      completions.value = page.completions;
      next.value = page.next;
      timezone.value = household.timezone;
      errorStatus.value = null;
      state.value = "loaded";
    } catch (error) {
      if (current === generation) {
        fail(error instanceof ApiError ? error.status : null);
      }
    }
  }

  // Rejects with the error and changes nothing when the request fails: the rows shown stay (R12).
  async function loadMore() {
    const current = generation;
    const householdId = useHouseholdStore().currentId;
    const page = await get(
      `/households/${householdId}/completions?after=${encodeURIComponent(next.value)}`,
    );
    if (current === generation) {
      completions.value = [...completions.value, ...page.completions];
      next.value = page.next;
    }
  }

  // After a photo change from History (R4, R5): a new array with a new object, so `days` and the
  // row's prop change. A completion no longer listed (a reload in between) is left alone.
  function setPhoto(completionId, photo) {
    completions.value = completions.value.map((completion) =>
      completion.id === completionId ? { ...completion, photo } : completion,
    );
  }

  // Consecutive groups by the day in the household's zone; the API order is newest first, so one
  // pass that starts a group when the day changes is enough.
  const days = computed(() => {
    const groups = [];
    for (const completion of completions.value) {
      const day = todayIn(timezone.value, new Date(completion.doneAt));
      if (groups.at(-1)?.day !== day) {
        groups.push({ day, completions: [] });
      }
      groups.at(-1).completions.push(completion);
    }
    return groups;
  });

  return {
    completions,
    next,
    timezone,
    state,
    errorStatus,
    days,
    load,
    loadMore,
    setPhoto,
  };
});
