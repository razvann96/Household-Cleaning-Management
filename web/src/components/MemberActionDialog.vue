<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { failureMessage } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import { exitHousehold, exitRemoved } from "@/householdExit.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useMembersStore } from "@/stores/members.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  // { kind: "remove" | "transfer" | "leave", member: { uid, name, role } }
  action: { type: Object, default: null },
});
const emit = defineEmits(["update:modelValue"]);

const { t } = useI18n();
const router = useRouter();
const household = useHouseholdStore();
const members = useMembersStore();

const message = ref(null); // { type, key, reason } of a failed request, shown under the text
const pending = ref(false);
const cancelButton = ref(null);

// The heir is the first other member in join order (R5). The members map has no order, so the
// heir is named only when exactly one other member exists.
function leaveMessageOf(list, ownUid) {
  const own = list.find((member) => member.uid === ownUid);
  if (own?.role !== "owner") {
    return { key: "members.leave.message" };
  }
  const others = list.filter((member) => member.uid !== ownUid);
  return others.length === 1
    ? { key: "members.leave.ownerNamed", params: { name: others[0].name } }
    : { key: "members.leave.ownerLongest" };
}

const kind = computed(() => props.action?.kind);
const params = computed(() => ({ name: props.action?.member.name ?? "" }));
const text = computed(() => {
  const { key, params: leaveParams } =
    kind.value === "leave"
      ? leaveMessageOf(members.members, members.ownUid)
      : { key: `members.${kind.value}.message`, params: params.value };
  return t(key, leaveParams ?? {});
});

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      message.value = null;
    }
  },
);

const close = () => emit("update:modelValue", false);

// The safe choice has the focus, so Enter does not confirm.
const focusCancel = () => cancelButton.value?.$el.focus();

async function confirm() {
  if (pending.value) {
    return;
  }
  const { kind: current, member } = props.action;
  pending.value = true;
  message.value = null;
  let householdId = null;
  try {
    if (current === "leave") {
      householdId = household.currentId;
      await members.leave();
    } else {
      await members[current](member.uid); // remove or transfer (R2, R3)
      close();
    }
  } catch (error) {
    // The user's own Leave answers 403 (membership check) or 404 once someone removed them: they
    // are out already, so the dialog joins the removal exit (removed-member-redirect R4).
    if (current === "leave" && [403, 404].includes(error.status)) {
      close();
      await exitRemoved(router, householdId);
      return;
    }
    // 403, 404, 409, network: the dialog stays open and the list as it was (R7).
    message.value = failureMessage(`members.${current}.error`, error);
    return;
  } finally {
    pending.value = false;
  }
  if (householdId) {
    // After the 204 the user has left: a failed navigation is not a failed Leave (R4).
    close();
    await exitHousehold(router, householdId);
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
    <v-card v-if="action" :title="t(`members.${kind}.title`, params)">
      <v-card-text>
        <p data-testid="member-action-message">{{ text }}</p>
        <BaseState
          v-if="message"
          type="error"
          :message="t(message.key)"
          :reason="message.reason"
          data-testid="member-action-error"
        />
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn ref="cancelButton" min-height="44" @click="close">
          {{ t("members.cancel") }}
        </v-btn>
        <v-btn
          :color="kind === 'transfer' ? 'primary' : 'error'"
          min-height="44"
          :loading="pending"
          data-testid="confirm-member-action"
          @click="confirm"
        >
          {{ t(`members.${kind}.confirm`) }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
