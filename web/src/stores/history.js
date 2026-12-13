import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { ApiError, get } from "@/api/http.js";
import { todayIn } from "@/days.js";
import { useHouseholdStore } from "@/stores/household.js";

// The query keys that filter History, in the order that wins when a URL has several (D116).
const FILTER_KEYS = ["roomId", "uid", "choreId"];

// The filter of a route query: the first key with a non-empty string value, as { key, value }, or
// null. An array value (`?uid=a&uid=b`) is not a filter.
export function filterOf(query) {
  const key = FILTER_KEYS.find(
    (name) => typeof query[name] === "string" && query[name] !== "",
  );
  return key ? { key, value: query[key] } : null;
}

// The household's completions, newest first, a page at a time (R8, R9).
export const useHistoryStore = defineStore("history", () => {
  const completions = ref([]);
  const next = ref(null); // the cursor of the next page; null after the last one
  const timezone = ref(null); // the household's zone: days and times are shown in it (D29)
  const state = ref("idle"); // idle | loading | loaded | error
  const errorStatus = ref(null);
  const filter = ref(null); // { key, value } or null: sent with every page
  // A page that answers after a new load() belongs to the old list and is dropped.
  let generation = 0;

  function fail(status) {
    state.value = "error";
    errorStatus.value = status;
  }

  // The filter goes with every page (R5); without one the paths stay as before.
  function pagePath(householdId, after) {
    const query = filter.value
      ? [`${filter.value.key}=${encodeURIComponent(filter.value.value)}`]
      : [];
    if (after !== undefined) {
      query.push(`after=${encodeURIComponent(after)}`);
    }
    const search = query.length ? `?${query.join("&")}` : "";
    return `/households/${householdId}/completions${search}`;
  }

  // Called on every visit and on every filter change, so a household switch needs no reset. The
  // household request is part of the load: without its time zone the days would be wrong.
  async function load(wanted = null) {
    filter.value = wanted;
    const householdId = useHouseholdStore().currentId;
    if (!householdId) {
      return fail(null);
    }
    const current = ++generation;
    state.value = "loading";
    try {
      const [page, household] = await Promise.all([
        get(pagePath(householdId)),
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
  // The stored filter is used, never an argument, so every page matches the first one (R5).
  async function loadMore() {
    const current = generation;
    const householdId = useHouseholdStore().currentId;
    const page = await get(pagePath(householdId, next.value));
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
    filter,
    days,
    load,
    loadMore,
    setPhoto,
  };
});
