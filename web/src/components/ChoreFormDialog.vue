<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import ChoreMoreOptions from "@/components/ChoreMoreOptions.vue";
import ChoreRepeatFields from "@/components/ChoreRepeatFields.vue";
import {
  MORE_FIELDS,
  apiFieldErrors,
  checkForm,
  choreChanges,
  newChoreBody,
  toForm,
} from "@/choreForm.js";
import { todayIn } from "@/days.js";
import { useChoresStore } from "@/stores/chores.js";

// A chore means edit; without one the dialog adds a chore to the room.
const props = defineProps({
  modelValue: { type: Boolean, required: true },
  room: { type: Object, required: true },
  chore: { type: Object, default: null },
});
const emit = defineEmits(["update:modelValue"]);

const { t } = useI18n();
const chores = useChoresStore();

const form = ref(toForm(null));
const errors = ref({}); // field → translation key, shown next to the field
const message = ref(null); // { type, key, reason } of a failed request, shown under the fields
const pending = ref(false);
const more = ref(null); // the "More options" section: "more" when expanded
const today = ref(""); // the household's day at the opening (D29)
const appliances = computed(() => props.room.appliances ?? []);

// A null item is the shared pool; Vuetify shows it as selected for a null model.
const assigneeItems = computed(() => [
  { value: null, title: t("rooms.chore.form.pool") },
  ...Object.entries(chores.members)
    .map(([uid, member]) => ({ value: uid, title: member.name }))
    .sort((a, b) => a.title.localeCompare(b.title)),
]);
const messages = (field) =>
  errors.value[field] ? [t(errors.value[field])] : [];

// Each opening starts clean: no value or message of the previous one stays.
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      // Today first: a new fixed rule starts from the household's day.
      today.value = todayIn(chores.timezone);
      form.value = toForm(props.chore, today.value);
      errors.value = {};
      message.value = null;
      more.value = null; // collapsed at every opening (R1)
    }
  },
);
// A local or API error on a field of the section opens it, so its message shows (R6, R9).
watch(errors, (fields) => {
  if (Object.keys(fields).some((field) => MORE_FIELDS.includes(field))) {
    more.value = "more";
  }
});

const close = () => emit("update:modelValue", false);

const checkAll = () =>
  checkForm(form.value, chores.members, {
    applianceTypes: appliances.value.map((appliance) => appliance.type),
    today: today.value,
  });

// On blur only this field's entry is merged: other fields keep their state.
function checkField(field) {
  const next = { ...errors.value };
  delete next[field];
  const found = checkAll()[field];
  if (found) {
    next[field] = found;
  }
  errors.value = next;
}

async function submit() {
  // :loading only blocks clicks; Enter in a field submits again (one request at a time, R7).
  if (pending.value) {
    return;
  }
  errors.value = checkAll();
  if (Object.keys(errors.value).length > 0) {
    return; // no request (R2)
  }
  const body = props.chore
    ? choreChanges(props.chore, form.value)
    : newChoreBody(props.room.id, form.value);
  if (Object.keys(body).length === 0) {
    return close(); // an edit without change (R5); a new chore's body is never empty
  }
  pending.value = true;
  message.value = null;
  try {
    await (props.chore
      ? chores.update(props.chore.id, body)
      : chores.create(body));
    close();
  } catch (error) {
    // roomId, body, 409, 404 and network failures name no shown field: the general message.
    errors.value = apiFieldErrors(
      error instanceof ApiError ? error.fields : {},
      form.value,
    );
    if (Object.keys(errors.value).length === 0) {
      message.value = failureMessage("rooms.chore.form.error.save", error);
    }
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="480"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card
      :title="
        t(chore ? 'rooms.chore.form.editTitle' : 'rooms.chore.form.addTitle')
      "
    >
      <v-form @submit.prevent="submit">
        <v-card-text>
          <v-text-field
            v-model="form.title"
            :label="t('rooms.chore.form.title')"
            :error-messages="messages('title')"
            autofocus
            data-testid="chore-title"
            @blur="checkField('title')"
          />
          <ChoreRepeatFields
            v-model:repeat="form.repeat"
            v-model:every-days="form.everyDays"
            v-model:fixed-mode="form.fixedMode"
            v-model:weekdays="form.weekdays"
            v-model:week-interval="form.weekInterval"
            v-model:monthly-kind="form.monthlyKind"
            v-model:month-day="form.monthDay"
            v-model:ordinal="form.ordinal"
            v-model:weekday="form.weekday"
            v-model:month-interval="form.monthInterval"
            v-model:year-month="form.yearMonth"
            v-model:year-day="form.yearDay"
            v-model:year-interval="form.yearInterval"
            :locked="form.fixedLocked"
            :errors="errors"
            @check="checkField('everyDays')"
          />
          <v-text-field
            v-model="form.minutes"
            type="number"
            :label="t('rooms.chore.form.minutes')"
            :error-messages="messages('minutes')"
            data-testid="chore-minutes"
            @blur="checkField('minutes')"
          />
          <v-select
            v-model="form.assignee"
            :items="assigneeItems"
            :label="t('rooms.chore.form.assignee')"
            :error-messages="messages('assignee')"
            data-testid="chore-assignee"
          />
          <ChoreMoreOptions
            v-model:open="more"
            v-model:effort="form.effort"
            v-model:importance="form.importance"
            v-model:notify="form.notify"
            v-model:appliance-type="form.applianceType"
            v-model:due-on="form.dueOn"
            :appliances="appliances"
            :today="today"
            :chore="chore"
            :timezone="chores.timezone"
            :errors="errors"
            @check="checkField('dueOn')"
          />
          <BaseState
            v-if="message"
            type="error"
            :message="t(message.key)"
            :reason="message.reason"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn min-height="44" @click="close">
            {{ t("rooms.form.cancel") }}
          </v-btn>
          <v-btn
            type="submit"
            color="primary"
            min-height="44"
            :loading="pending"
            data-testid="chore-save"
          >
            {{ t("rooms.form.save") }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>
