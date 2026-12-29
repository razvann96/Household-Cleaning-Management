<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { failureMessage } from "@/apiErrors.js";
import { pickImage, photoFailure, uploadPhoto } from "@/photos.js";
import { noticeOf } from "@/planActions.js";
import { roomNotice } from "@/roomCheckoff.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";

// Today's snackbar: what was just recorded, with Undo and Add photo. Always mounted, so an upload
// or an undo still reports, through the page alert, after the snackbar closed, unless the
// household changed.
const open = defineModel({ type: Boolean, required: true });
const props = defineProps({
  // What Undo takes back and the notice names: { completion, action, until } or a room's { room, answer }.
  done: { type: Object, default: null },
  // A new key remounts the snackbar: its 8 s timer starts on activation only. The key is on the
  // inner snackbar, not on this component: a remounted component would drop a late upload's emit.
  noticeKey: { type: Number, required: true },
});
// A page alert ({ type, key, reason? }) or null to clear it.
const emit = defineEmits(["message", "undone"]);

const { t, locale } = useI18n();
const plan = usePlanStore();
const household = useHouseholdStore();
const undoing = ref(false);

// A photo belongs to one completion that was done (R1): no room answer, Skip or Postpone.
const PHOTO_ACTIONS = ["done", "partial", "yesterday"];

// `until` is set only for Postpone, so no other notice formats a day.
const notice = computed(() => {
  if (!props.done) {
    return "";
  }
  if (props.done.room) {
    const { key, params } = roomNotice(props.done.room, props.done.answer);
    return t(key, params);
  }
  const { completion, action, until } = props.done;
  const { key, params } = noticeOf(action, until, locale.value);
  return t(key, { title: completion.chore.title, ...params });
});

// An all-already-recorded room answer has nothing to take back.
const undoable = computed(
  () => !props.done?.room || props.done.answer.completions.length > 0,
);
const photoable = computed(() => PHOTO_ACTIONS.includes(props.done?.action));

// A removal's 403 changes currentId inside the request, before the catch runs (F3); a switch can
// happen while the picker is open. An alert after that belongs to the household that was left.
function report(householdId, message) {
  if (household.currentId === householdId) {
    emit("message", message);
  }
}

async function onUndo() {
  const householdId = household.currentId;
  emit("message", null);
  open.value = false;
  undoing.value = true;
  try {
    const { room, answer, completion } = props.done;
    await (room ? plan.undoAll(answer.completions) : plan.undo(completion));
  } catch (error) {
    report(householdId, failureMessage("today.error.undo", error));
  } finally {
    undoing.value = false;
    emit("undone");
  }
}

// The completion and the household are read at tap time: a later notice may replace `done`, or a
// switch the household, while the picker is open. The photo still goes to that completion (R3).
async function onAddPhoto() {
  const { completion } = props.done;
  const householdId = household.currentId;
  const picking = pickImage(); // before any await: the tap's user activation opens the picker
  open.value = false;
  emit("message", null);
  const file = await picking;
  if (!file) {
    return; // cancelled: nothing sent
  }
  try {
    await uploadPhoto(householdId, completion, file);
    report(householdId, { type: "success", key: "photo.added" });
  } catch (error) {
    report(householdId, photoFailure(error)); // the completion keeps its photo state (R4)
  }
}
</script>

<template>
  <v-snackbar
    :key="noticeKey"
    v-model="open"
    :timeout="8000"
    data-testid="undo-snackbar"
  >
    {{ notice }}
    <template #actions>
      <v-btn
        v-if="photoable"
        min-height="44"
        data-testid="add-photo"
        @click="onAddPhoto"
      >
        {{ t("photo.add") }}
      </v-btn>
      <v-btn
        v-if="undoable"
        min-height="44"
        :disabled="undoing"
        data-testid="undo"
        @click="onUndo"
      >
        {{ t("today.undo") }}
      </v-btn>
    </template>
  </v-snackbar>
</template>
