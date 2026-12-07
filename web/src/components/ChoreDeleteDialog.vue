<script setup>
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import BaseState from "@/components/BaseState.vue";
import { useChoresStore } from "@/stores/chores.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  chore: { type: Object, default: null }, // null until a Delete is chosen
});
const emit = defineEmits(["update:modelValue"]);

const { t } = useI18n();
const chores = useChoresStore();

const errorKey = ref(null); // a translation key, shown under the text
const pending = ref(false);
const cancelButton = ref(null);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      errorKey.value = null;
    }
  },
);

const close = () => emit("update:modelValue", false);

// The safe choice has the focus, so Enter does not delete (R2).
const focusCancel = () => cancelButton.value?.$el.focus();

// One request at a time (R5); the store treats a 404 as deleted (R4).
async function confirm() {
  if (pending.value) {
    return;
  }
  pending.value = true;
  errorKey.value = null;
  try {
    await chores.remove(props.chore.id);
    close();
  } catch {
    errorKey.value = "rooms.chore.delete.error";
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
    @after-enter="focusCancel"
  >
    <v-card
      :title="t('rooms.chore.delete.title', { title: chore?.title ?? '' })"
    >
      <v-card-text>
        <p data-testid="chore-delete-message">
          {{ t("rooms.chore.delete.message") }}
        </p>
        <BaseState v-if="errorKey" type="error" :message="t(errorKey)" />
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn ref="cancelButton" min-height="44" @click="close">
          {{ t("rooms.delete.cancel") }}
        </v-btn>
        <v-btn
          color="error"
          min-height="44"
          :loading="pending"
          data-testid="confirm-chore-delete"
          @click="confirm"
        >
          {{ t("rooms.chore.delete.confirm") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
