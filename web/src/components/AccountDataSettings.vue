<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { exportFileName, saveExport, shareFile } from "@/accountExport.js";
import { getFile } from "@/api/http.js";
import { reasonOf } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import { POPUP_ERRORS, useAuthStore } from "@/stores/auth.js";

const RULES = ["sole", "shared", "final", "download"];

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();

const downloading = ref(false);
const downloadReason = ref(null); // the reason key of a failed download (R4)
const shareLater = ref(null); // a File the share sheet refused without a new tap (R3)
const dialog = ref(false);
const deleting = ref(false);
const deleteMessage = ref(null); // { key, reason } of a failed delete (R7)
const cancelButton = ref(null);

async function save(action) {
  downloading.value = true;
  downloadReason.value = null;
  try {
    const outcome = await action();
    shareLater.value = outcome.result === "tap" ? outcome.file : null;
  } catch (error) {
    downloadReason.value = reasonOf(error);
  } finally {
    downloading.value = false;
  }
}

// After a "tap" result the same button reads "Save the file" and opens the share sheet as its
// first statement, with the new tap's user activation (R3).
function download() {
  if (downloading.value) {
    return;
  }
  if (shareLater.value) {
    const sharing = shareFile(shareLater.value);
    save(() => sharing);
    return;
  }
  save(async () => {
    const { blob, disposition } = await getFile("/me/export");
    return saveExport(blob, exportFileName(disposition));
  });
}

const downloadLabel = () =>
  t(shareLater.value ? "account.export.saveFile" : "account.export.download");

function openDialog() {
  deleteMessage.value = null;
  dialog.value = true;
}

// The safe choice has the focus, so Enter does not confirm.
const focusCancel = () => cancelButton.value?.$el.focus();

// Only translated keys (VUE-5): Firebase and API messages are for developers.
function deleteFailure(error) {
  let reason = reasonOf(error);
  if (POPUP_ERRORS.includes(error?.code)) {
    reason = "auth.error.popup";
  } else if (error?.code === "auth/user-mismatch") {
    reason = "account.delete.mismatch";
  }
  return { key: "account.delete.error", reason };
}

// Not async: deleteAccount() opens the popup before any await (R6).
function confirmDelete() {
  if (deleting.value) {
    return;
  }
  deleting.value = true;
  deleteMessage.value = null;
  auth
    .deleteAccount()
    .then(
      // No redirect: the account is gone (R8). A failed navigation is not a failed delete.
      () => router.replace({ name: "sign-in" }).catch(() => {}),
      (error) => {
        deleteMessage.value = deleteFailure(error); // the dialog stays (R7)
      },
    )
    .finally(() => {
      deleting.value = false;
    });
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("account.title") }}</h2>
  <div class="d-flex flex-wrap ga-2">
    <v-btn
      variant="tonal"
      min-height="44"
      :loading="downloading"
      data-testid="export-download"
      @click="download"
    >
      {{ downloadLabel() }}
    </v-btn>
    <v-btn
      color="error"
      variant="tonal"
      min-height="44"
      data-testid="account-delete"
      @click="openDialog"
    >
      {{ t("account.delete.button") }}
    </v-btn>
  </div>
  <BaseState
    v-if="downloadReason"
    type="error"
    :message="t('account.export.error')"
    :reason="downloadReason"
    data-testid="export-error"
  />
  <v-dialog v-model="dialog" max-width="480" @after-enter="focusCancel">
    <v-card :title="t('account.delete.title')">
      <v-card-text data-testid="account-delete-rules">
        <p v-for="rule in RULES" :key="rule" class="mb-2">
          {{ t(`account.delete.rules.${rule}`) }}
        </p>
        <BaseState
          v-if="deleteMessage"
          type="error"
          :message="t(deleteMessage.key)"
          :reason="deleteMessage.reason"
          data-testid="account-delete-error"
        />
        <BaseState
          v-if="downloadReason"
          type="error"
          :message="t('account.export.error')"
          :reason="downloadReason"
        />
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn ref="cancelButton" min-height="44" @click="dialog = false">
          {{ t("account.delete.cancel") }}
        </v-btn>
        <v-btn
          min-height="44"
          :loading="downloading"
          data-testid="dialog-export-download"
          @click="download"
        >
          {{ downloadLabel() }}
        </v-btn>
        <v-btn
          color="error"
          min-height="44"
          :loading="deleting"
          data-testid="confirm-account-delete"
          @click="confirmDelete"
        >
          {{ t("account.delete.confirm") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
