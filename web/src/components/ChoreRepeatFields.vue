<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import ChoreMonthlyFields from "@/components/ChoreMonthlyFields.vue";
import ChoreYearlyFields from "@/components/ChoreYearlyFields.vue";
import { weekdayNames } from "@/fixedRule.js";

// The chore dialog's repeat fields: after N days, once, or on fixed days (weekly, monthly or yearly).
// A fixed rule the form cannot edit is shown, not edited (R7).
const repeat = defineModel("repeat", { type: String, required: true });
const everyDays = defineModel("everyDays", { required: true });
const fixedMode = defineModel("fixedMode", { type: String, required: true });
const weekdays = defineModel("weekdays", { type: Array, required: true });
const weekInterval = defineModel("weekInterval", { required: true });
const monthlyKind = defineModel("monthlyKind", {
  type: String,
  required: true,
});
const monthDay = defineModel("monthDay", { required: true });
const ordinal = defineModel("ordinal", { required: true });
const weekday = defineModel("weekday", { required: true });
const monthInterval = defineModel("monthInterval", { required: true });
const yearMonth = defineModel("yearMonth", { required: true });
const yearDay = defineModel("yearDay", { required: true });
const yearInterval = defineModel("yearInterval", { required: true });

const emit = defineEmits(["check"]);

defineProps({
  locked: { type: Boolean, default: false },
  errors: { type: Object, default: () => ({}) }, // field → translation key
});

const { t, locale } = useI18n();

const days = computed(() => weekdayNames(locale.value));
const intervals = [1, 2, 3, 4];
</script>

<template>
  <p v-if="locked" class="mb-4" data-testid="chore-fixed">
    {{ t("rooms.chore.form.repeat") }}: {{ t("rooms.chore.fixed") }}
  </p>
  <template v-else>
    <v-btn-toggle
      v-model="repeat"
      mandatory
      divided
      variant="outlined"
      class="flex-wrap h-auto mb-4"
      :aria-label="t('rooms.chore.form.repeat')"
    >
      <v-btn value="elastic" min-height="44" data-testid="chore-repeat-elastic">
        {{ t("rooms.chore.form.repeatElastic") }}
      </v-btn>
      <v-btn value="once" min-height="44" data-testid="chore-repeat-once">
        {{ t("rooms.chore.form.repeatOnce") }}
      </v-btn>
      <v-btn value="fixed" min-height="44" data-testid="chore-repeat-fixed">
        {{ t("rooms.chore.form.repeatFixed") }}
      </v-btn>
    </v-btn-toggle>
    <v-text-field
      v-if="repeat === 'elastic'"
      v-model="everyDays"
      type="number"
      :label="t('rooms.chore.form.everyDays')"
      :error-messages="errors.everyDays ? [t(errors.everyDays)] : []"
      data-testid="chore-days"
      @blur="emit('check')"
    />
    <div v-if="repeat === 'fixed'" class="mb-2">
      <v-btn-toggle
        v-model="fixedMode"
        mandatory
        divided
        variant="outlined"
        class="flex-wrap h-auto mb-4"
        :aria-label="t('rooms.chore.form.repeatFixed')"
      >
        <v-btn value="weekly" min-height="44" data-testid="chore-fixed-weekly">
          {{ t("rooms.chore.form.fixedWeekly") }}
        </v-btn>
        <v-btn
          value="monthly"
          min-height="44"
          data-testid="chore-fixed-monthly"
        >
          {{ t("rooms.chore.form.fixedMonthly") }}
        </v-btn>
        <v-btn value="yearly" min-height="44" data-testid="chore-fixed-yearly">
          {{ t("rooms.chore.form.fixedYearly") }}
        </v-btn>
      </v-btn-toggle>
      <template v-if="fixedMode === 'weekly'">
        <v-btn-toggle
          v-model="weekdays"
          multiple
          divided
          variant="outlined"
          class="flex-wrap h-auto mb-4"
          :aria-label="t('rooms.chore.form.weekdays')"
        >
          <v-btn
            v-for="day in days"
            :key="day.code"
            :value="day.code"
            min-height="44"
            min-width="44"
            :aria-label="day.long"
            :data-testid="`chore-weekday-${day.code}`"
          >
            {{ day.short }}
          </v-btn>
        </v-btn-toggle>
        <v-select
          v-model="weekInterval"
          :items="intervals"
          :label="t('rooms.chore.form.weekInterval')"
          :error-messages="errors.weekInterval ? [t(errors.weekInterval)] : []"
          data-testid="chore-week-interval"
        />
      </template>
      <ChoreMonthlyFields
        v-else-if="fixedMode === 'monthly'"
        v-model:monthly-kind="monthlyKind"
        v-model:month-day="monthDay"
        v-model:ordinal="ordinal"
        v-model:weekday="weekday"
        v-model:month-interval="monthInterval"
        :errors="errors"
      />
      <ChoreYearlyFields
        v-else
        v-model:year-month="yearMonth"
        v-model:year-day="yearDay"
        v-model:year-interval="yearInterval"
        :errors="errors"
      />
      <!-- The weekday toggle has no error-messages slot: one line under the fields (R5, R9). -->
      <p
        v-if="errors.weekdays ?? errors.fixedRule"
        class="text-error text-body-2"
        role="alert"
        data-testid="chore-fixed-error"
      >
        {{ t(errors.weekdays ?? errors.fixedRule) }}
      </p>
    </div>
  </template>
</template>
