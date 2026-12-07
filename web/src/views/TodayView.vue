<script setup>
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import PlanRow from "@/components/PlanRow.vue";
import { usePlanStore } from "@/stores/plan.js";

const { t } = useI18n();
const plan = usePlanStore();

const message = ref(null); // { type: "error" | "info", key }
const done = ref(null); // the last completion: what Undo takes back
const snackbar = ref(false);
const noticeKey = ref(0);
const undoing = ref(false);

// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(plan.state));
const chores = computed(() => plan.plan?.chores ?? []);
const later = computed(() => plan.plan?.later ?? []);
const empty = computed(
  () => chores.value.length === 0 && later.value.length === 0,
);

onMounted(() => plan.load());

async function onDone(chore) {
  message.value = null;
  try {
    const completion = await plan.complete(chore);
    if (completion) {
      done.value = completion;
      // A new key remounts the snackbar: its 8 s timer starts on activation only.
      noticeKey.value += 1;
      snackbar.value = true;
    }
  } catch (error) {
    const already = error instanceof ApiError && error.status === 409;
    message.value = already
      ? { type: "info", key: "today.alreadyDone" }
      : { type: "error", key: "today.error.complete" };
  }
}

async function onUndo() {
  message.value = null;
  snackbar.value = false;
  undoing.value = true;
  try {
    await plan.undo(done.value);
  } catch {
    message.value = { type: "error", key: "today.error.undo" };
  } finally {
    undoing.value = false;
  }
}
</script>

<template>
  <BasePage :title="t('pages.today.title')">
    <BaseState v-if="loading" type="loading" />
    <template v-else-if="plan.state === 'error'">
      <BaseState type="error" :message="t('today.error.load')" />
      <v-btn min-height="44" data-testid="plan-retry" @click="plan.load()">
        {{ t("today.retry") }}
      </v-btn>
    </template>
    <template v-else>
      <!-- Above the empty state too: a Done or Undo on the last chore can fail (R7, R8). -->
      <!-- No icon: the app loads no icon font; the text carries the meaning. -->
      <v-alert
        v-if="message"
        :type="message.type"
        :icon="false"
        variant="tonal"
        class="mb-4"
        data-testid="plan-message"
      >
        {{ t(message.key) }}
      </v-alert>
      <BaseState v-if="empty" type="empty" :message="t('today.empty')" />
      <template v-else>
        <p class="mb-4" data-testid="plan-summary">
          {{
            t("today.summary", {
              left: plan.plan.left,
              budget: plan.plan.budget,
              used: plan.plan.used,
            })
          }}
        </p>
        <ul v-if="chores.length" class="pa-0" style="list-style: none">
          <PlanRow
            v-for="chore in chores"
            :key="chore.id"
            :chore="chore"
            :pending="plan.isPending(chore.id)"
            @done="onDone(chore)"
          />
        </ul>
        <p v-else>{{ t("today.noneFits") }}</p>
        <v-expansion-panels v-if="later.length" class="mt-4">
          <v-expansion-panel data-testid="later">
            <v-expansion-panel-title>
              {{ t("today.later", { n: later.length }) }}
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <ul class="pa-0" style="list-style: none">
                <PlanRow
                  v-for="chore in later"
                  :key="chore.id"
                  :chore="chore"
                  :pending="plan.isPending(chore.id)"
                  @done="onDone(chore)"
                />
              </ul>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </template>
    </template>
    <!-- Outside the state branches: a refresh never unmounts it (R6). -->
    <v-snackbar
      :key="noticeKey"
      v-model="snackbar"
      :timeout="8000"
      data-testid="undo-snackbar"
    >
      {{ t("today.completed", { title: done?.chore.title }) }}
      <template #actions>
        <v-btn
          min-height="44"
          :disabled="undoing"
          data-testid="undo"
          @click="onUndo"
        >
          {{ t("today.undo") }}
        </v-btn>
      </template>
    </v-snackbar>
  </BasePage>
</template>
