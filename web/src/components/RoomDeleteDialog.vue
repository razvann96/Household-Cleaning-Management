<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { ApiError } from "@/api/http.js";
import { failureMessage, reasonOfStatus } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  room: { type: Object, required: true },
});
// deleting: true before the request, false when it fails; the page must not show not-found meanwhile (R8).
const emit = defineEmits(["update:modelValue", "deleting"]);

const { t } = useI18n();
const router = useRouter();
const rooms = useRoomsStore();
const chores = useChoresStore();

const message = ref(null); // { type, key, reason } of a failed request, shown under the text
const pending = ref(false);
const cancelButton = ref(null);

// The count the user confirms is the count sent: cascade only when chores are shown.
const count = computed(() => chores.byRoom(props.room.id).length);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      message.value = null;
    }
  },
);

const close = () => emit("update:modelValue", false);

// The safe choice has the focus, so Enter does not delete (R6).
const focusCancel = () => cancelButton.value?.$el.focus();

async function confirm() {
  if (pending.value) {
    return;
  }
  const cascade = count.value > 0;
  pending.value = true;
  message.value = null;
  emit("deleting", true); // before the store drops the room
  try {
    await rooms.remove(props.room.id, { cascade });
    // This component may be unmounted by now; the router still navigates (R8).
    await router.replace({ name: "rooms" });
  } catch (error) {
    emit("deleting", false); // the room stays
    if (error instanceof ApiError && error.status === 409 && !cascade) {
      // The count was stale: show the new one and let the user confirm again (R7).
      await chores.load();
      if (chores.state === "error") {
        message.value = {
          type: "error",
          key: "rooms.delete.error",
          reason: reasonOfStatus(chores.errorStatus),
        };
      }
    } else {
      // 404, network
      message.value = failureMessage("rooms.delete.error", error);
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
    <v-card :title="t('rooms.delete.title', { name: room.name })">
      <v-card-text>
        <p data-testid="delete-message">
          {{ t("rooms.delete.message", count) }}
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
          data-testid="confirm-delete"
          @click="confirm"
        >
          {{ t("rooms.delete.confirm", count) }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
