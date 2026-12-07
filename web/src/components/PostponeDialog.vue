<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { addDays, isDay } from "@/days.js";
import { POSTPONE_PRESETS, postponeRange } from "@/planActions.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  chore: { type: Object, default: null }, // null until a Postpone is chosen
  day: { type: String, default: null }, // the plan's day: none before the first load
});
const emit = defineEmits(["update:modelValue", "postpone"]);

const { t } = useI18n();

const picked = ref("");
const error = ref(null);

// addDays throws without a day, so the range and every button wait for the plan's day.
const range = computed(() =>
  isDay(props.day) ? postponeRange(props.day) : null,
);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      picked.value = "";
      error.value = null;
    }
  },
);

const close = () => emit("update:modelValue", false);

function send(until) {
  emit("postpone", until);
  close();
}

// The same range as the API (VUE-7): a day outside it is never sent.
function confirm() {
  if (!range.value) {
    return;
  }
  const { min, max } = range.value;
  if (!isDay(picked.value) || picked.value < min || picked.value > max) {
    error.value = t("today.postpone.range");
    return;
  }
  send(picked.value);
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="480"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card :title="t('today.postpone.title', { title: chore?.title ?? '' })">
      <v-card-text>
        <div class="d-flex flex-wrap ga-2 mb-4">
          <v-btn
            v-for="preset in POSTPONE_PRESETS"
            :key="preset.key"
            min-height="44"
            variant="tonal"
            :disabled="!range"
            :data-testid="`postpone-${preset.key}`"
            @click="send(addDays(day, preset.days))"
          >
            {{ t(`today.postpone.${preset.key}`) }}
          </v-btn>
        </div>
        <v-text-field
          v-model="picked"
          type="date"
          :min="range?.min"
          :max="range?.max"
          :label="t('today.postpone.pick')"
          :error-messages="error ?? []"
          data-testid="postpone-day"
        />
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn min-height="44" @click="close">
          {{ t("today.postpone.cancel") }}
        </v-btn>
        <v-btn
          color="primary"
          min-height="44"
          :disabled="!range"
          data-testid="postpone-confirm"
          @click="confirm"
        >
          {{ t("today.postpone.confirm") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
