<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { reasonOf } from "@/apiErrors.js";
import {
  checkSchedule,
  digestHint,
  scheduleBody,
  scheduleFieldErrors,
  toScheduleForm,
} from "@/digestSchedule.js";
import { useHouseholdStore } from "@/stores/household.js";

const { t } = useI18n();
const household = useHouseholdStore();

// Filled once: the parent mounts the form only with a loaded profile and a reload remounts it. No
// watch on the profile, so a save of another section keeps unsaved edits here (R10).
const form = ref(toScheduleForm(household.profile));
const errors = ref({}); // translation keys by "digestTime", "from", "to" or "quietHours"
const failure = ref(null); // the reason key of a failed save without field errors
const pending = ref(false);
const saved = ref(false);
const hint = computed(() => digestHint(form.value));

const errorText = (key) => (key ? [t(key)] : []);

// On blur only this field's entry is merged; "quietHours" is left to Save.
function checkField(field) {
  const next = { ...errors.value };
  delete next[field];
  const error = checkSchedule(form.value)[field];
  if (error) {
    next[field] = error;
  }
  errors.value = next;
}

async function save() {
  // :loading only blocks clicks; Enter in a field submits again.
  if (pending.value) {
    return;
  }
  saved.value = false;
  failure.value = null;
  errors.value = checkSchedule(form.value);
  if (Object.keys(errors.value).length > 0) {
    return;
  }
  pending.value = true;
  try {
    const profile = await household.updateProfile(scheduleBody(form.value));
    form.value = toScheduleForm(profile);
    saved.value = true;
  } catch (error) {
    // The entered values stay, so the member corrects them instead of typing again (R6).
    const fieldErrors = scheduleFieldErrors(error?.fields);
    if (fieldErrors) {
      errors.value = fieldErrors;
    } else {
      failure.value = reasonOf(error);
    }
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <form novalidate data-testid="digest-schedule" @submit.prevent="save">
    <h3 class="text-subtitle-1 mb-2">
      {{ t("pages.settings.notifications.schedule.title") }}
    </h3>
    <v-text-field
      v-model="form.digestTime"
      type="time"
      :label="t('pages.settings.notifications.schedule.digestTime')"
      :hint="t('pages.settings.notifications.schedule.digestHint')"
      persistent-hint
      :error-messages="errorText(errors.digestTime)"
      class="mb-2"
      data-testid="digest-time"
      @blur="checkField('digestTime')"
    />
    <v-switch
      v-model="form.quiet"
      :label="t('pages.settings.notifications.schedule.quietHours')"
      color="primary"
      min-height="44"
      hide-details
      data-testid="quiet-switch"
    />
    <template v-if="form.quiet">
      <div class="d-flex flex-wrap ga-4">
        <v-text-field
          v-model="form.from"
          type="time"
          :label="t('pages.settings.notifications.schedule.from')"
          :error-messages="errorText(errors.from)"
          class="time-field"
          data-testid="quiet-from"
          @blur="checkField('from')"
        />
        <v-text-field
          v-model="form.to"
          type="time"
          :label="t('pages.settings.notifications.schedule.to')"
          :error-messages="errorText(errors.to)"
          class="time-field"
          data-testid="quiet-to"
          @blur="checkField('to')"
        />
      </div>
      <p
        v-if="errors.quietHours"
        class="text-error mb-4"
        data-testid="quiet-error"
      >
        {{ t(errors.quietHours) }}
      </p>
    </template>
    <p v-if="hint" class="text-medium-emphasis mb-4" data-testid="digest-hint">
      {{ t(hint.key, { time: hint.time }) }}
    </p>
    <v-btn
      type="submit"
      color="primary"
      min-height="44"
      :loading="pending"
      :disabled="pending"
      data-testid="digest-save"
    >
      {{ t("pages.settings.notifications.schedule.save") }}
    </v-btn>
    <p v-if="saved" role="status" class="mt-2" data-testid="digest-saved">
      {{ t("pages.settings.notifications.schedule.saved") }}
    </p>
    <v-alert
      v-if="failure"
      type="error"
      variant="tonal"
      class="mt-4"
      data-testid="digest-failure"
    >
      {{ t("pages.settings.notifications.schedule.saveError") }}
      {{ t(failure) }}
    </v-alert>
  </form>
</template>

<style scoped>
/* Side by side from about 360px; each stacks on a narrower screen (VUE-6). */
.time-field {
  flex: 1 1 9rem;
}
</style>
