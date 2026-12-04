<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  type: {
    type: String,
    required: true,
    validator: (value) => ["loading", "empty", "error"].includes(value),
  },
  message: { type: String, default: "" },
});

const { t } = useI18n();

const text = computed(() => props.message || t(`states.${props.type}`));
// An error interrupts the user; loading and empty are polite status updates.
const role = computed(() => (props.type === "error" ? "alert" : "status"));
</script>

<template>
  <div :role="role" class="d-flex align-center ga-3 py-4">
    <v-progress-circular
      v-if="type === 'loading'"
      indeterminate
      size="24"
      aria-hidden="true"
    />
    <span>{{ text }}</span>
  </div>
</template>
