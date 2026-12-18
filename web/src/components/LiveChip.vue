<script setup>
import { useI18n } from "vue-i18n";

// Whether other sessions' changes arrive: nothing when off, "Live" or "Updates paused".
// The keys stay under today.live.* for every live page; the page passes the margin as a class.
defineProps({
  status: {
    type: String,
    required: true,
    validator: (value) => ["off", "live", "paused"].includes(value),
  },
});

const { t } = useI18n();
</script>

<template>
  <!-- Text only, no touch target: it says whether other sessions' changes arrive (R8). -->
  <v-chip
    v-if="status !== 'off'"
    size="small"
    variant="tonal"
    :color="status === 'live' ? 'success' : 'warning'"
    data-testid="live-chip"
  >
    {{ t(status === "live" ? "today.live.on" : "today.live.paused") }}
  </v-chip>
</template>
