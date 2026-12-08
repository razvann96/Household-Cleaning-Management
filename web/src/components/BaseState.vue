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
  reason: { type: String, default: "" }, // a translation key, said after the message
});

const { t } = useI18n();

const text = computed(() => {
  const message = props.message || t(`states.${props.type}`);
  return props.reason ? `${message} ${t(props.reason)}` : message;
});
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
