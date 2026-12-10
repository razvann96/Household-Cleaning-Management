<script setup>
import { ref } from "vue";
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
