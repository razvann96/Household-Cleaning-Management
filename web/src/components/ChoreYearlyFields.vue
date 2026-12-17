<script setup>
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { MAX_YEAR_INTERVAL, daysInMonth, monthNames } from "@/fixedRule.js";

// The Yearly part of the chore dialog's fixed fields: one day of one month, every 1 or 2 years.
const yearMonth = defineModel("yearMonth", { required: true });
const yearDay = defineModel("yearDay", { required: true });
const yearInterval = defineModel("yearInterval", { required: true });

defineProps({
  errors: { type: Object, default: () => ({}) }, // field → translation key
});

const { t, locale } = useI18n();

const months = computed(() => monthNames(locale.value));
// Only the days of the picked month; February has 28 (R3).
const days = computed(() =>
  Array.from({ length: daysInMonth(yearMonth.value) }, (_, i) => i + 1),
);
const intervals = Array.from({ length: MAX_YEAR_INTERVAL }, (_, i) => i + 1);
const messages = (errors, field) => (errors[field] ? [t(errors[field])] : []);

// A day the new month lacks becomes its last day (R4); a day it has is kept, without an update.
watch(yearMonth, (month) => {
  const last = daysInMonth(month);
  if (yearDay.value > last) {
    yearDay.value = last;
  }
});
</script>

<template>
  <v-select
    v-model="yearMonth"
    :items="months"
    :label="t('rooms.chore.form.yearMonth')"
    data-testid="chore-year-month"
  />
  <v-select
    v-model="yearDay"
    :items="days"
    :label="t('rooms.chore.form.yearDay')"
    :error-messages="messages(errors, 'yearDay')"
    data-testid="chore-year-day"
  />
  <v-select
    v-model="yearInterval"
    :items="intervals"
    :label="t('rooms.chore.form.yearInterval')"
    :error-messages="messages(errors, 'yearInterval')"
    data-testid="chore-year-interval"
  />
</template>
