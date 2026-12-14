<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  MAX_MONTH_INTERVAL,
  ORDINALS,
  ordinalKey,
  weekdayNames,
} from "@/fixedRule.js";

// The Monthly part of the chore dialog's fixed fields: one day of the month or the nth weekday,
// every 1 to 12 months.
const monthlyKind = defineModel("monthlyKind", {
  type: String,
  required: true,
});
const monthDay = defineModel("monthDay", { required: true });
const ordinal = defineModel("ordinal", { required: true });
const weekday = defineModel("weekday", { required: true });
const monthInterval = defineModel("monthInterval", { required: true });

defineProps({
  errors: { type: Object, default: () => ({}) }, // field → translation key
});

const { t, locale } = useI18n();

const monthDays = computed(() => [
  ...Array.from({ length: 31 }, (_, index) => ({
    value: index + 1,
    title: String(index + 1),
  })),
  { value: -1, title: t("rooms.chore.form.lastDay") },
]);
// Days 29 to 31 are missing in some months; the API skips those months (R4).
const monthDayHint = computed(() =>
  monthDay.value >= 29
    ? t("rooms.chore.form.monthDayHint", { day: monthDay.value })
    : undefined,
);
const ordinals = computed(() =>
  ORDINALS.map((value) => ({ value, title: t(ordinalKey(value)) })),
);
const weekdays = computed(() =>
  weekdayNames(locale.value).map(({ code, long }) => ({
    value: code,
    title: long,
  })),
);
const intervals = Array.from({ length: MAX_MONTH_INTERVAL }, (_, i) => i + 1);
const messages = (errors, field) => (errors[field] ? [t(errors[field])] : []);
</script>

<template>
  <v-btn-toggle
    v-model="monthlyKind"
    mandatory
    divided
    variant="outlined"
    class="flex-wrap h-auto mb-4"
    :aria-label="t('rooms.chore.form.fixedMonthly')"
  >
    <v-btn value="day" min-height="44" data-testid="chore-monthly-day">
      {{ t("rooms.chore.form.monthlyKind.day") }}
    </v-btn>
    <v-btn value="weekday" min-height="44" data-testid="chore-monthly-weekday">
      {{ t("rooms.chore.form.monthlyKind.weekday") }}
    </v-btn>
  </v-btn-toggle>
  <v-select
    v-if="monthlyKind === 'day'"
    v-model="monthDay"
    :items="monthDays"
    :label="t('rooms.chore.form.monthDay')"
    :hint="monthDayHint"
    persistent-hint
    :error-messages="messages(errors, 'monthDay')"
    data-testid="chore-month-day"
  />
  <template v-else>
    <v-select
      v-model="ordinal"
      :items="ordinals"
      :label="t('rooms.chore.form.ordinal')"
      data-testid="chore-ordinal"
    />
    <v-select
      v-model="weekday"
      :items="weekdays"
      :label="t('rooms.chore.form.monthWeekday')"
      :error-messages="messages(errors, 'monthWeekday')"
      data-testid="chore-month-weekday"
    />
  </template>
  <v-select
    v-model="monthInterval"
    :items="intervals"
    :label="t('rooms.chore.form.monthInterval')"
    :error-messages="messages(errors, 'monthInterval')"
    data-testid="chore-month-interval"
  />
</template>
