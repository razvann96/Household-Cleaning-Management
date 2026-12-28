<script setup>
import QRCode from "qrcode";
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  url: { type: String, required: true },
  validUntil: { type: String, required: true }, // already formatted
});

const { t } = useI18n();

// Checked once: the share sheet exists on most phones, rarely on desktop browsers (R5).
const canShare =
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const message = ref(null); // { key, error } of the last Copy or Share
const qr = ref(null); // PNG data URL, or null while loading or after a failure
const qrFailed = ref(false);

// Made once: the parent keys this component by link id, so `url` never changes (R5).
onMounted(async () => {
  try {
    qr.value = await QRCode.toDataURL(props.url, {
      errorCorrectionLevel: "M",
      margin: 4,
      width: 200,
      color: { dark: "#000000", light: "#FFFFFF" }, // fixed: scan contrast, not themed
    });
  } catch {
    qrFailed.value = true;
  }
});

function downloadQr() {
  const a = document.createElement("a");
  a.href = qr.value;
  a.download = "invite-qr.png";
  a.click();
}

async function copy() {
  try {
    // A missing Clipboard API (no secure context) throws here too.
    await navigator.clipboard.writeText(props.url);
    message.value = { key: "invites.settings.copied", error: false };
  } catch {
    message.value = { key: "invites.settings.copyError", error: true };
  }
}

async function share() {
  message.value = null;
  try {
    await navigator.share({
      title: t("invites.share.title"),
      text: t("invites.share.text", { app: t("common.appName") }),
      url: props.url,
    });
  } catch (error) {
    // AbortError: the user closed the share sheet, nothing went wrong.
    if (error?.name !== "AbortError") {
      message.value = { key: "invites.settings.shareError", error: true };
    }
  }
}
</script>

<template>
  <div data-testid="new-invite">
    <v-text-field
      :model-value="url"
      :label="t('invites.settings.linkLabel')"
      readonly
      hide-details
      data-testid="new-invite-url"
      @focus="$event.target.select()"
    />
    <p class="mt-2">
      {{ t("invites.settings.validUntil", { date: validUntil }) }}
    </p>
    <p class="text-medium-emphasis">{{ t("invites.settings.shownOnce") }}</p>
    <img
      v-if="qr"
      :src="qr"
      :alt="t('invites.settings.qrAlt')"
      width="200"
      height="200"
      class="d-block mt-2"
      data-testid="invite-qr"
    />
    <p
      v-else-if="qrFailed"
      role="alert"
      class="text-error mt-2"
      data-testid="invite-qr-error"
    >
      {{ t("invites.settings.qrError") }}
    </p>
    <div class="d-flex flex-wrap ga-2 mt-2">
      <v-btn
        variant="tonal"
        min-height="44"
        data-testid="copy-invite"
        @click="copy"
      >
        {{ t("invites.settings.copy") }}
      </v-btn>
      <v-btn
        v-if="canShare"
        variant="tonal"
        min-height="44"
        data-testid="share-invite"
        @click="share"
      >
        {{ t("invites.settings.share") }}
      </v-btn>
      <v-btn
        v-if="qr"
        variant="tonal"
        min-height="44"
        data-testid="download-qr"
        @click="downloadQr"
      >
        {{ t("invites.settings.qrDownload") }}
      </v-btn>
    </div>
    <p
      v-if="message"
      :role="message.error ? 'alert' : 'status'"
      :class="['mt-2', { 'text-error': message.error }]"
      data-testid="invite-message"
    >
      {{ t(message.key) }}
    </p>
  </div>
</template>
