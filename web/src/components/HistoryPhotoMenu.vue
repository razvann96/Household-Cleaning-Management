<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";
import { UI_ICONS } from "@/icons.js";
import { pickImage, photoFailure, removePhoto, uploadPhoto } from "@/photos.js";
import { useHistoryStore } from "@/stores/history.js";
import { useHouseholdStore } from "@/stores/household.js";

// A History row's ⋮ menu: Add photo, or Replace and Remove (R2–R5). Outcomes go to the page
// snackbar as { type, key, reason? } (R7).
const props = defineProps({
  completion: { type: Object, required: true },
});
const emit = defineEmits(["message"]);

const { t } = useI18n();
const history = useHistoryStore();
const household = useHouseholdStore();
const busy = ref(false); // a request is running
const confirming = ref(false); // the Remove dialog is open
const cancelButton = ref(null);
const title = computed(() => props.completion.chore.title);

// The safe choice has the focus, so Enter does not remove (D92).
const focusCancel = () => cancelButton.value?.$el.focus();

// Each handler reads the row at tap time.
async function onPick() {
  const { completion } = props;
  const file = await pickImage(); // called before the first await, in the tap (user activation)
  if (!file) {
    return; // cancelled: nothing sent
  }
  busy.value = true;
  try {
    const updated = await uploadPhoto(household.currentId, completion, file);
    history.setPhoto(completion.id, updated.photo); // the thumbnail reloads on uploadedAt (R4)
    emit("message", { type: "success", key: "photo.added" });
  } catch (error) {
    emit("message", photoFailure(error)); // the row stays as it was (R6)
  } finally {
    busy.value = false;
  }
}

// The dialog closes first, so a failure shows in the page snackbar (R6, R7). A 404 means the photo
// is already gone (another member removed it): the row shows the same end state as a removal.
async function onRemove() {
  const { completion } = props;
  confirming.value = false;
  busy.value = true;
  try {
    await removePhoto(household.currentId, completion);
    history.setPhoto(completion.id, null);
    emit("message", { type: "success", key: "photo.removed" });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      history.setPhoto(completion.id, null);
      emit("message", { type: "success", key: "photo.removed" });
    } else {
      emit("message", failureMessage("photo.error.remove", error));
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <v-menu>
    <template #activator="{ props: menu }">
      <v-btn
        v-bind="menu"
        :icon="UI_ICONS.menu"
        variant="text"
        width="44"
        height="44"
        :disabled="busy"
        :loading="busy"
        :aria-label="t('photo.actions', { title })"
        data-testid="photo-actions"
      />
    </template>
    <v-list>
      <v-list-item
        v-if="!completion.photo"
        min-height="44"
        data-testid="photo-add"
        @click="onPick"
      >
        {{ t("photo.add") }}
      </v-list-item>
      <template v-else>
        <v-list-item
          min-height="44"
          data-testid="photo-replace"
          @click="onPick"
        >
          {{ t("photo.replace") }}
        </v-list-item>
        <v-list-item
          min-height="44"
          data-testid="photo-remove"
          @click="confirming = true"
        >
          {{ t("photo.remove") }}
        </v-list-item>
      </template>
    </v-list>
  </v-menu>
  <v-dialog v-model="confirming" max-width="480" @after-enter="focusCancel">
    <v-card :title="t('photo.removeTitle', { title })">
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn
          ref="cancelButton"
          min-height="44"
          data-testid="photo-remove-cancel"
          @click="confirming = false"
        >
          {{ t("photo.cancel") }}
        </v-btn>
        <v-btn
          color="error"
          min-height="44"
          data-testid="photo-remove-confirm"
          @click="onRemove"
        >
          {{ t("photo.remove") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
