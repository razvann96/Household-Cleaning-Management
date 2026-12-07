<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import BaseState from "@/components/BaseState.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  room: { type: Object, required: true },
  appliance: { type: Object, default: null }, // null until a Delete is chosen
  label: { type: String, default: "" }, // the name the room page shows for the appliance
});
const emit = defineEmits(["update:modelValue"]);

const { t } = useI18n();
const rooms = useRoomsStore();
const chores = useChoresStore();

const errorKey = ref(null); // a translation key, shown under the text
const pending = ref(false);
const cancelButton = ref(null);

const count = computed(() =>
  props.appliance
    ? chores
        .byRoom(props.room.id)
        .filter((chore) => chore.appliance?.type === props.appliance.type)
        .length
    : 0,
);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      errorKey.value = null;
    }
  },
);

const close = () => emit("update:modelValue", false);

// The safe choice has the focus, so Enter does not delete (R3).
const focusCancel = () => cancelButton.value?.$el.focus();

async function confirm() {
  if (pending.value) {
    return;
  }
  const cascade = count.value > 0; // the count shown is the count sent (R4)
  pending.value = true;
  errorKey.value = null;
  try {
    await rooms.removeAppliance(props.room.id, props.appliance.type, {
      cascade,
    });
    close();
  } catch (error) {
    if (error instanceof ApiError && error.status === 409 && !cascade) {
      // The count was stale: show the new one and let the user confirm again (R5).
      await chores.load();
      if (chores.state === "error") {
        errorKey.value = "rooms.appliances.delete.error";
      }
    } else {
      errorKey.value = "rooms.appliances.delete.error"; // 404, network (R6)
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
    @after-enter="focusCancel"
  >
    <v-card :title="t('rooms.appliances.delete.title', { name: label })">
      <v-card-text>
        <p data-testid="appliance-delete-message">
          {{ t("rooms.appliances.delete.message", count) }}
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
          data-testid="confirm-appliance-delete"
          @click="confirm"
        >
          {{ t("rooms.appliances.delete.confirm", count) }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
