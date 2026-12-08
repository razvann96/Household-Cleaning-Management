<script setup>
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import ChoreRow from "@/components/ChoreRow.vue";
import ChoreSortBuilder from "@/components/ChoreSortBuilder.vue";
import { formatSort, parseSort, sortChores } from "@/choreSort.js";
import { useChoresStore } from "@/stores/chores.js";

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const chores = useChoresStore();

// The URL is the only copy of the sort, so reload, back and forward keep it without a watcher (R7).
const criteria = computed(() => parseSort(route.query.sort));
const sorted = computed(() =>
  sortChores(chores.chores, criteria.value, locale.value),
);
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(chores.state));

// replace, not push: a sort change adds no history entry (R7).
function setCriteria(next) {
  router.replace({ query: { ...route.query, sort: formatSort(next) } });
}

onMounted(() => chores.load());
</script>

<template>
  <BasePage :title="t('pages.chores.title')">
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
      <ul class="pa-0" style="list-style: none">
        <ChoreRow
          v-for="chore in sorted"
          :key="chore.id"
          :chore="chore"
          :timezone="chores.timezone"
          overview
        />
      </ul>
    </template>
  </BasePage>
</template>
