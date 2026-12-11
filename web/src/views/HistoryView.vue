<script setup>
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { reasonOf, reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import HistoryRow from "@/components/HistoryRow.vue";
import { formatDay } from "@/planActions.js";
import { useHistoryStore } from "@/stores/history.js";

// TODO(TD-history-infinite-scroll-1): the room and person filters and the chore link come in history-filters-ui.

const { t, locale } = useI18n();
const history = useHistoryStore();

const moreFailure = ref(null); // why the last later page failed
// The page snackbar for photo outcomes (R7): { type, key, reason? }. A new key remounts it, so
// its timer restarts.
const notice = ref(null);
const noticeOpen = ref(false);
const noticeKey = ref(0);
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(history.state));

onMounted(() => history.load());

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
        @click="history.load()"
      >
        {{ t("history.retry") }}
      </v-btn>
    </template>
    <BaseState
      v-else-if="history.completions.length === 0"
      type="empty"
      :message="t('history.empty')"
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
