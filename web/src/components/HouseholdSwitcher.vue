<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { failureMessage } from "@/apiErrors.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";
import { useRoomsStore } from "@/stores/rooms.js";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const household = useHouseholdStore();
const rooms = useRoomsStore();
const chores = useChoresStore();
const plan = usePlanStore();

const pending = ref(false);
const message = ref(null); // failureMessage of the last failed switch
const failed = ref(false);

const items = computed(() =>
  household.households.map(({ id, name, role }) => ({
    value: id,
    title: `${name} · ${t(`nav.household.${role}`)}`,
  })),
);

// Saves the choice, then shows Today of the chosen household (R8). Plan, history, calendar and
// invites load on every visit; rooms and chores keep their list, so they are reset here.
async function switchTo(id) {
  if (pending.value || id === household.currentId) {
    return;
  }
  pending.value = true;
  try {
    await household.select(id);
  } catch (error) {
    // The select is controlled, so it still shows the current household (R9, VUE-5).
    message.value = failureMessage("nav.household.switchError", error);
    failed.value = true;
    return;
  } finally {
    pending.value = false;
  }
  rooms.reset();
  chores.reset();
  // A push to the route already shown mounts nothing, so Today loads the plan here.
  if (route.name === "today") {
    await plan.load();
  } else {
    await router.push({ name: "today" });
  }
}
</script>

<template>
  <div v-if="household.households.length >= 2">
    <v-select
      :items="items"
      :model-value="household.currentId"
      :label="t('nav.household.label')"
      :disabled="pending"
      density="comfortable"
      hide-details
      data-testid="household-switcher"
      @update:model-value="switchTo"
    />
    <v-snackbar
      v-model="failed"
      color="error"
      data-testid="household-switch-error"
    >
      {{ message && t(message.key) }}
      {{ message && t(message.reason) }}
    </v-snackbar>
  </div>
</template>
