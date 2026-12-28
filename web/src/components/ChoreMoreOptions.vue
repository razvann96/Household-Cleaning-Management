<script setup>
import { computed, useId } from "vue";
import { useI18n } from "vue-i18n";
import { applianceLabel } from "@/applianceLabel.js";
import { LEVELS, MAX_DAYS_AHEAD, NOTIFY } from "@/choreForm.js";
import { addDays } from "@/days.js";

// The chore dialog's collapsible "More options" section; the dialog owns the values and the errors.
const open = defineModel("open", { default: null }); // "more" when expanded
const effort = defineModel("effort", { type: Number, required: true });
const importance = defineModel("importance", { type: Number, required: true });
const notify = defineModel("notify", { type: String, required: true });
const applianceType = defineModel("applianceType", { default: null });
const dueOn = defineModel("dueOn", { default: "" });

const emit = defineEmits(["check"]);

const props = defineProps({
  appliances: { type: Array, default: () => [] }, // the room's
  today: { type: String, required: true }, // the household's day key
  chore: { type: Object, default: null }, // null on add
  timezone: { type: String, default: null },
  errors: { type: Object, required: true }, // field → translation key
});

const { t, te, locale } = useI18n();

// The shown field names also name the toggles for screen readers (VUE-6).
const ids = { effort: useId(), importance: useId() };
const EFFORT_LABELS = ["effortLight", "effortMedium", "effortHeavy"];
const IMPORTANCE_LABELS = [
  "importanceLow",
  "importanceNormal",
  "importanceHigh",
];

const messages = (field) =>
  props.errors[field] ? [t(props.errors[field])] : [];
const notifyItems = computed(() =>
  NOTIFY.map((value) => ({
    value,
    title: t(`rooms.chore.form.notify.${value}`),
  })),
);
// A null item is no appliance; the names as the room page shows them.
const applianceItems = computed(() => [
  { value: null, title: t("rooms.chore.form.noAppliance") },
  ...props.appliances.map((appliance) => ({
    value: appliance.type,
    title: applianceLabel(appliance, { t, te }),
  })),
]);
const maxDay = computed(() => addDays(props.today, MAX_DAYS_AHEAD));
// What an empty field means: due today on add; on edit the schedule stays (R5).
const dueHint = computed(() => {
  if (!props.chore) {
    return t("rooms.chore.form.dueEmptyNew");
  }
  if (!props.chore.nextDueAt) {
    return t("rooms.chore.form.dueNone");
  }
  const date = new Intl.DateTimeFormat(locale.value, {
    timeZone: props.timezone ?? undefined,
    dateStyle: "medium",
  }).format(new Date(props.chore.nextDueAt));
  return t("rooms.chore.form.dueCurrent", { date });
});
</script>

<template>
  <v-expansion-panels v-model="open" class="mb-4">
    <v-expansion-panel value="more">
      <v-expansion-panel-title data-testid="chore-more">
        {{ t("rooms.chore.form.more") }}
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <div
          :id="ids.effort"
          class="text-body-2 mb-1"
          data-testid="chore-effort-label"
        >
          {{ t("rooms.chore.form.effort") }}
        </div>
        <v-input
          :error-messages="messages('effort')"
          hide-details="auto"
          class="mb-4"
        >
          <v-btn-toggle
            v-model="effort"
            mandatory
            divided
            variant="outlined"
            class="flex-wrap h-auto"
            role="group"
            :aria-labelledby="ids.effort"
          >
            <v-btn
              v-for="(level, index) in LEVELS"
              :key="level"
              :value="level"
              min-height="44"
              :data-testid="`chore-effort-${level}`"
            >
              {{ t(`rooms.chore.form.${EFFORT_LABELS[index]}`) }}
            </v-btn>
          </v-btn-toggle>
        </v-input>
        <div
          :id="ids.importance"
          class="text-body-2 mb-1"
          data-testid="chore-importance-label"
        >
          {{ t("rooms.chore.form.importance") }}
        </div>
        <v-input
          :error-messages="messages('importance')"
          hide-details="auto"
          class="mb-4"
        >
          <v-btn-toggle
            v-model="importance"
            mandatory
            divided
            variant="outlined"
            class="flex-wrap h-auto"
            role="group"
            :aria-labelledby="ids.importance"
          >
            <v-btn
              v-for="(level, index) in LEVELS"
              :key="level"
              :value="level"
              min-height="44"
              :data-testid="`chore-importance-${level}`"
            >
              {{ t(`rooms.chore.form.${IMPORTANCE_LABELS[index]}`) }}
            </v-btn>
          </v-btn-toggle>
        </v-input>
        <v-select
          v-model="notify"
          :items="notifyItems"
          :label="t('rooms.chore.form.notify.label')"
          :error-messages="messages('notify')"
          data-testid="chore-notify"
        />
        <v-select
          v-model="applianceType"
          :items="applianceItems"
          :label="t('rooms.chore.form.appliance')"
          :error-messages="messages('applianceType')"
          data-testid="chore-appliance"
        />
        <v-text-field
          v-model="dueOn"
          type="date"
          clearable
          :min="today"
          :max="maxDay"
          :label="t('rooms.chore.form.dueOn')"
          :hint="dueHint"
          persistent-hint
          :error-messages="messages('dueOn')"
          data-testid="chore-due"
          @blur="emit('check')"
        />
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
