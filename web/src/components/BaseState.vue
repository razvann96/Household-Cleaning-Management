<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { UI_ICONS } from "@/icons.js";

const props = defineProps({
  type: {
    type: String,
    required: true,
    validator: (value) => ["loading", "empty", "error"].includes(value),
  },
  message: { type: String, default: "" },
  reason: { type: String, default: "" }, // a translation key, said after the message
});

const { t } = useI18n();

const text = computed(() => {
  const message = props.message || t(`states.${props.type}`);
  return props.reason ? `${message} ${t(props.reason)}` : message;
});
// An error interrupts the user; loading and empty are polite status updates.
const role = computed(() => (props.type === "error" ? "alert" : "status"));
// Loading keeps its spinner as its icon: a static one would read as frozen.
</script>

<template>
  <div
    :role="role"
    class="d-flex flex-column align-center ga-2 py-6 text-center"
  >
    <v-progress-circular
      v-if="type === 'loading'"
      indeterminate
      size="48"
      aria-hidden="true"
    />
    <v-icon
      v-else
      :icon="UI_ICONS[type]"
      size="48"
      class="text-medium-emphasis"
      data-testid="state-icon"
    />
    <span>{{ text }}</span>
  </div>
</template>
