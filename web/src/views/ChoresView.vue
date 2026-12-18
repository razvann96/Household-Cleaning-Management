<script setup>
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import ChoreFilters from "@/components/ChoreFilters.vue";
import ChoreRow from "@/components/ChoreRow.vue";
import ChoreSortBuilder from "@/components/ChoreSortBuilder.vue";
import LiveChip from "@/components/LiveChip.vue";
import { filterChores, parseFilters, withFilters } from "@/choreFilters.js";
import { formatSort, parseSort, sortChores } from "@/choreSort.js";
import { useLiveLists } from "@/liveUpdates.js";
import { useChoresStore } from "@/stores/chores.js";

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const chores = useChoresStore();
// A refetch replaces only the list: the sort and the filters stay in the URL (R6).
const { status: liveStatus } = useLiveLists(() => chores.state === "loaded");

// The URL is the only copy of the sort and the filters, so reload, back and forward keep them
// without a watcher (R7 of chores-multi-sort, R5).
const criteria = computed(() => parseSort(route.query.sort));
const filters = computed(() => parseFilters(route.query));
const shown = computed(() =>
  sortChores(
    filterChores(chores.chores, filters.value),
    criteria.value,
    locale.value,
  ),
);
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(chores.state));

// replace, not push: a sort change adds no history entry (R7).
function setCriteria(next) {
  router.replace({ query: { ...route.query, sort: formatSort(next) } });
}

// replace, not push: a filter change adds no history entry either (R5).
function setFilters(next) {
  router.replace({ query: withFilters(route.query, next) });
}

onMounted(() => chores.load());
</script>

<template>
  <BasePage :title="t('pages.chores.title')">
    <!-- Outside the state branches: with no chores and with no match too. -->
    <LiveChip :status="liveStatus" class="mb-4 mr-2" />
    <BaseState v-if="loading" type="loading" />
    <template v-else-if="chores.state === 'error'">
      <BaseState
        type="error"
        :message="t('pages.chores.error')"
        :reason="reasonOfStatus(chores.errorStatus)"
      />
      <v-btn min-height="44" data-testid="chores-retry" @click="chores.load()">
        {{ t("pages.chores.retry") }}
      </v-btn>
    </template>
    <BaseState
      v-else-if="chores.chores.length === 0"
      type="empty"
      :message="t('pages.chores.empty')"
    />
    <template v-else>
      <ChoreSortBuilder
        :model-value="criteria"
        @update:model-value="setCriteria"
      />
      <ChoreFilters :model-value="filters" @update:model-value="setFilters" />
      <!-- With no filters the list is never empty here: an empty list means no chore matches (R7). -->
      <template v-if="shown.length === 0">
        <BaseState type="empty" :message="t('pages.chores.filter.noMatch')" />
        <v-btn
          min-height="44"
          data-testid="filters-clear"
          @click="setFilters({ room: null, assignee: null, due: [] })"
        >
          {{ t("pages.chores.filter.clear") }}
        </v-btn>
      </template>
      <ul v-else class="plain-list">
        <ChoreRow
          v-for="chore in shown"
          :key="chore.id"
          :chore="chore"
          :timezone="chores.timezone"
          overview
        />
      </ul>
    </template>
  </BasePage>
</template>
