<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { reasonOf, reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import HistoryFilters from "@/components/HistoryFilters.vue";
import HistoryRow from "@/components/HistoryRow.vue";
import { formatDay } from "@/planActions.js";
import { filterOf, useHistoryStore } from "@/stores/history.js";

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const history = useHistoryStore();
// The URL is the filter, so a reload or a shared link keeps it (R2).
const filter = computed(() => filterOf(route.query));

const moreFailure = ref(null); // why the last later page failed
// The page snackbar for photo outcomes (R7): { type, key, reason? }. A new key remounts it, so
// its timer restarts.
const notice = ref(null);
const noticeOpen = ref(false);
const noticeKey = ref(0);
// "idle" counts as loading: the first render runs before the watch's load() sets the state.
const loading = computed(() => ["idle", "loading"].includes(history.state));

// One load per filter (R1, R2, R4): the source is a string, so a new query object with the same
// filter does not reload. The guard: leaving History changes the route before unmount.
watch(
  () => (filter.value ? `${filter.value.key}=${filter.value.value}` : ""),
  () => {
    if (route.name !== "history") {
      return;
    }
    moreFailure.value = null;
    history.load(filter.value);
  },
  { immediate: true },
);

// Replacing the whole query keeps one filter (R3); null clears it (R7, R8). Replace, not push:
// Back leaves History instead of stepping through the filters (R4).
function applyFilter(wanted) {
  router.replace({ query: wanted ? { [wanted.key]: wanted.value } : {} });
}

function show(message) {
  notice.value = message;
  noticeKey.value += 1;
  noticeOpen.value = true;
}

// VInfiniteScroll asks for more near the end; `empty` stops further requests (R9), and `error` keeps
// the rows and shows the error slot with Retry (R12).
async function onLoad({ done }) {
  if (history.next === null) {
    return done("empty");
  }
  try {
    await history.loadMore();
    moreFailure.value = null;
    done(history.next === null ? "empty" : "ok");
  } catch (failure) {
    moreFailure.value = failure;
    done("error");
  }
}
</script>

<template>
  <BasePage :title="t('pages.history.title')">
    <!-- Outside the state chain: shown while loading, on an error and on an empty result, so a bad
         filter can always be cleared. -->
    <HistoryFilters :filter="filter" @change="applyFilter" />
    <BaseState v-if="loading" type="loading" />
    <template v-else-if="history.state === 'error'">
      <BaseState
        type="error"
        :message="t('history.error.load')"
        :reason="reasonOfStatus(history.errorStatus)"
      />
      <v-btn
        min-height="44"
        data-testid="history-retry"
        @click="history.load(filter)"
      >
        {{ t("history.retry") }}
      </v-btn>
    </template>
    <BaseState
      v-else-if="history.completions.length === 0"
      type="empty"
      :message="filter ? t('history.filter.empty') : t('history.empty')"
    />
    <v-infinite-scroll v-else @load="onLoad">
      <section v-for="group in history.days" :key="group.day" class="mb-4">
        <h2 class="text-subtitle-1">{{ formatDay(group.day, locale) }}</h2>
        <ul class="pa-0" style="list-style: none">
          <HistoryRow
            v-for="completion in group.completions"
            :key="completion.id"
            :completion="completion"
            :timezone="history.timezone"
            @message="show"
          />
        </ul>
      </section>
      <template #empty>
        <p data-testid="history-end">{{ t("history.end") }}</p>
      </template>
      <template #error="{ props }">
        <BaseState
          type="error"
          :message="t('history.error.more')"
          :reason="reasonOf(moreFailure)"
        />
        <v-btn v-bind="props" min-height="44" data-testid="history-more-retry">
          {{ t("history.retry") }}
        </v-btn>
      </template>
    </v-infinite-scroll>
    <!-- After the state chain, so a state change does not unmount it. -->
    <v-snackbar
      :key="noticeKey"
      v-model="noticeOpen"
      :timeout="6000"
      :color="notice?.type === 'error' ? 'error' : undefined"
      data-testid="history-snackbar"
    >
      {{ notice && t(notice.key) }} {{ notice?.reason && t(notice.reason) }}
    </v-snackbar>
  </BasePage>
</template>
