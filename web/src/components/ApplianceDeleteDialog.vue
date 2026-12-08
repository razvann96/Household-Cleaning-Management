<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import { failureMessage, reasonOfStatus } from "@/apiErrors.js";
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

const message = ref(null); // { type, key, reason } of a failed request, shown under the text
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
      message.value = null;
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
  message.value = null;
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
        message.value = {
          type: "error",
          key: "rooms.appliances.delete.error",
          reason: reasonOfStatus(chores.errorStatus),
        };
      }
    } else {
      // 404, network (R6)
      message.value = failureMessage("rooms.appliances.delete.error", error);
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
        <BaseState
          v-if="message"
          type="error"
          :message="t(message.key)"
          :reason="message.reason"
        />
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
