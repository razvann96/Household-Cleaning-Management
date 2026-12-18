<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import PlanRow from "@/components/PlanRow.vue";
import { usePlanStore } from "@/stores/plan.js";

// The loaded plan of Today: the summary, the chores that fit, "nothing fits" and Later.
// Today handles the actions and holds the dialogs, so a refresh never closes them (R6).
// Rendered only for a loaded plan that is neither away nor empty, so plan.plan is set.
const emit = defineEmits(["done", "record"]);

const { t } = useI18n();
const plan = usePlanStore();
const chores = computed(() => plan.plan?.chores ?? []);
const later = computed(() => plan.plan?.later ?? []);
</script>

<template>
  <p class="mb-4" data-testid="plan-summary">
    {{
      t("today.summary", {
        left: plan.plan.left,
        budget: plan.plan.budget,
        used: plan.plan.used,
      })
    }}
  </p>
  <ul v-if="chores.length" class="plain-list">
    <PlanRow
      v-for="chore in chores"
      :key="chore.id"
      :chore="chore"
      :pending="plan.isPending(chore.id)"
      @done="emit('done', chore)"
      @record="(action) => emit('record', chore, action)"
    />
  </ul>
  <p v-else>{{ t("today.noneFits") }}</p>
  <v-expansion-panels v-if="later.length" class="mt-4">
    <v-expansion-panel data-testid="later">
      <v-expansion-panel-title>
        {{ t("today.later", { n: later.length }) }}
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <ul class="plain-list">
          <PlanRow
            v-for="chore in later"
            :key="chore.id"
            :chore="chore"
            :pending="plan.isPending(chore.id)"
            @done="emit('done', chore)"
            @record="(action) => emit('record', chore, action)"
          />
        </ul>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
