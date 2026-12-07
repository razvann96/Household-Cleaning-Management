<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import BaseState from "@/components/BaseState.vue";
import ChoreMoreOptions from "@/components/ChoreMoreOptions.vue";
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
const errorKey = ref(null); // a translation key, shown under the fields
const pending = ref(false);
const more = ref(null); // the "More options" section: "more" when expanded
const today = ref(""); // the household's day at the opening (D29)
const appliances = computed(() => props.room.appliances ?? []);

const fixed = computed(() => props.chore?.recurrence?.type === "fixed");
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
      form.value = toForm(props.chore);
      errors.value = {};
      errorKey.value = null;
      more.value = null; // collapsed at every opening (R1)
      today.value = todayIn(chores.timezone);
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

async function submit() {
  // :loading only blocks clicks; Enter in a field submits again (one request at a time, R7).
  if (pending.value) {
    return;
  }
  errors.value = checkForm(form.value, chores.members, {
    applianceTypes: appliances.value.map((appliance) => appliance.type),
    today: today.value,
  });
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
  errorKey.value = null;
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
      errorKey.value = "rooms.chore.form.error.save";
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
          />
          <p v-if="fixed" class="mb-4" data-testid="chore-fixed">
            {{ t("rooms.chore.form.repeat") }}: {{ t("rooms.chore.fixed") }}
          </p>
          <template v-else>
            <v-btn-toggle
              v-model="form.repeat"
              mandatory
              divided
              variant="outlined"
              class="mb-4"
              :aria-label="t('rooms.chore.form.repeat')"
            >
              <v-btn
                value="elastic"
                min-height="44"
                data-testid="chore-repeat-elastic"
              >
                {{ t("rooms.chore.form.repeatElastic") }}
              </v-btn>
              <v-btn
                value="once"
                min-height="44"
                data-testid="chore-repeat-once"
              >
                {{ t("rooms.chore.form.repeatOnce") }}
              </v-btn>
            </v-btn-toggle>
            <v-text-field
              v-if="form.repeat === 'elastic'"
              v-model="form.everyDays"
              type="number"
              :label="t('rooms.chore.form.everyDays')"
              :error-messages="messages('everyDays')"
              data-testid="chore-days"
            />
          </template>
          <v-text-field
            v-model="form.minutes"
            type="number"
            :label="t('rooms.chore.form.minutes')"
            :error-messages="messages('minutes')"
            data-testid="chore-minutes"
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
          />
          <BaseState v-if="errorKey" type="error" :message="t(errorKey)" />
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
