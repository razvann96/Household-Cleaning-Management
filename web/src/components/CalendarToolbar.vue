<script setup>
import { useI18n } from "vue-i18n";
import { VIEWS } from "@/calendarView.js";

defineProps({
  title: { type: String, required: true },
  atStart: { type: Boolean, default: false }, // the window's first day is shown: no Prev (R3)
  atEnd: { type: Boolean, default: false },
});
const view = defineModel("view", { type: String, required: true });
const mine = defineModel("mine", { type: Boolean, default: false });
defineEmits(["prev", "today", "next"]);

const { t } = useI18n();
</script>

<template>
  <!-- Wraps, so it fits a 360px screen (VUE-6). -->
  <div class="d-flex flex-wrap align-center ga-2 mb-4">
    <v-btn
      icon="$prev"
      variant="text"
      size="44"
      :aria-label="t('calendar.prev')"
      :disabled="atStart"
      data-testid="calendar-prev"
      @click="$emit('prev')"
    />
    <v-btn
      variant="tonal"
      min-height="44"
      data-testid="calendar-today"
      @click="$emit('today')"
    >
      {{ t("calendar.today") }}
    </v-btn>
    <v-btn
      icon="$next"
      variant="text"
      size="44"
      :aria-label="t('calendar.next')"
      :disabled="atEnd"
      data-testid="calendar-next"
      @click="$emit('next')"
    />
    <h2 class="text-h6 flex-grow-1" data-testid="calendar-title">
      {{ title }}
    </h2>
    <v-btn-toggle
      v-model="view"
      mandatory
      density="comfortable"
      variant="outlined"
      divided
      :aria-label="t('calendar.views.label')"
    >
      <v-btn
        v-for="name in VIEWS"
        :key="name"
        :value="name"
        min-height="44"
        :data-testid="`calendar-view-${name}`"
      >
        {{ t(`calendar.views.${name}`) }}
      </v-btn>
    </v-btn-toggle>
    <v-switch
      v-model="mine"
      :label="t('calendar.mine')"
      color="primary"
      hide-details
      class="flex-grow-0"
      data-testid="calendar-mine"
    />
  </div>
</template>
