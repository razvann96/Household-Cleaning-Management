<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import catalog from "@/i18n/locales/catalog/en.json";
import { useRoomsStore } from "@/stores/rooms.js";

// Same limit as checkName in api/src/validation/households.js (MAX_NAME_LENGTH there).
const MAX_NAME_LENGTH = 60;

// A room means rename; without one the dialog creates a room.
const props = defineProps({
  modelValue: { type: Boolean, required: true },
  room: { type: Object, default: null },
});
const emit = defineEmits(["update:modelValue", "saved"]);

const { t, locale } = useI18n();
const rooms = useRoomsStore();

const type = ref(null);
const name = ref("");
const nameError = ref(null); // a translation key, shown next to the field
const message = ref(null); // { type, key, reason } of a failed request, shown under the fields
const pending = ref(false);

const typeTitle = (key) => t(`catalog.roomTypes.${key}`);
const typeItems = computed(() =>
  Object.keys(catalog.catalog.roomTypes).map((key) => ({
    value: key,
    title: typeTitle(key),
  })),
);
const nameErrors = computed(() =>
  nameError.value ? [t(nameError.value)] : [],
);

// Each opening starts clean: no value or message of the previous one stays.
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      type.value = null;
      name.value = props.room?.name ?? "";
      nameError.value = null;
      message.value = null;
    }
  },
);

// The type's name is a suggestion (R2); a name the user typed is kept.
function pickType(key) {
  const suggested = type.value ? typeTitle(type.value) : "";
  if (name.value === "" || name.value === suggested) {
    name.value = typeTitle(key);
  }
  type.value = key;
}

const close = () => emit("update:modelValue", false);

// Same rule as checkName in the API (VUE-7); used on blur and on Save.
function checkName() {
  const trimmed = name.value.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH;
  nameError.value = valid ? null : "rooms.form.error.name";
  return valid;
}

async function submit() {
  // :loading only blocks clicks; Enter in the field submits again.
  if (pending.value) {
    return;
  }
  if (!checkName()) {
    return;
  }
  const trimmed = name.value.trim();
  pending.value = true;
  nameError.value = null;
  message.value = null;
  try {
    const saved = props.room
      ? await rooms.rename(props.room.id, trimmed)
      : await rooms.create({
          type: type.value,
          name: trimmed,
          locale: locale.value,
        });
    close();
    emit("saved", saved);
  } catch (error) {
    // The API's field message is developer text (VUE-5): show the translated one.
    if (error instanceof ApiError && error.fields.name) {
      nameError.value = "rooms.form.error.name";
    } else {
      // 409, 404, other 400s, network (R9)
      message.value = failureMessage("rooms.form.error.save", error);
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
      :title="t(room ? 'rooms.form.renameTitle' : 'rooms.form.createTitle')"
    >
      <v-form @submit.prevent="submit">
        <v-card-text>
          <v-select
            v-if="!room"
            :model-value="type"
            :items="typeItems"
            :label="t('rooms.form.type')"
            data-testid="room-type"
            @update:model-value="pickType"
          />
          <!-- Create: the dialog focuses its first field, the type, which is picked first. -->
          <v-text-field
            v-model="name"
            :label="t('rooms.form.name')"
            :error-messages="nameErrors"
            :autofocus="!!room"
            data-testid="room-name"
            @blur="checkName"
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
            :disabled="!room && !type"
            data-testid="room-save"
          >
            {{ t("rooms.form.save") }}
          </v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </v-dialog>
</template>
