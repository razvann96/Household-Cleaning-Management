<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { get } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";

// The join page's own sentences: 410 is outside apiErrors (D131), 409 comes only from accept.
const LINK_MESSAGES = new Map([
  [404, "invites.join.notFound"],
  [410, "invites.join.expired"],
  [409, "invites.join.full"],
]);

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const household = useHouseholdStore();
const rooms = useRoomsStore();
const chores = useChoresStore();

const status = ref("loading"); // loading | ready | failed
const preview = ref(null); // { householdName, invitedBy, expiresAt, alreadyMember }
const message = ref(null); // { key, reason?, final } of a failed preview or join
const pending = ref(false);

// final: the link itself is unusable, so no retry or Join is offered.
function messageOf(error, genericKey) {
  const key = LINK_MESSAGES.get(error?.status);
  return key
    ? { key, final: true }
    : { ...failureMessage(genericKey, error), final: false };
}

// Formatted as in Settings: an expiry is an instant, shown in the browser's time zone.
const formatDate = (iso) =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

async function loadPreview() {
  status.value = "loading";
  message.value = null;
  try {
    preview.value = await get(
      `/invites/${encodeURIComponent(route.params.token)}`,
    );
    status.value = "ready";
  } catch (error) {
    message.value = messageOf(error, "invites.join.error");
    status.value = "failed";
  }
}

onMounted(loadPreview);

// Also Open Today for a member: their accept writes nothing (D129), so the choice is saved after
// it, and the invited household becomes current either way (R10).
async function enter() {
  if (pending.value) {
    return;
  }
  pending.value = true;
  message.value = null;
  try {
    const householdId = await household.join(route.params.token);
    if (preview.value.alreadyMember) {
      await household.select(householdId);
    }
    rooms.reset(); // the previous household's data never shows
    chores.reset();
    await router.push({ name: "today" });
  } catch (error) {
    message.value = messageOf(error, "invites.join.joinError");
  } finally {
    pending.value = false;
  }
}

// After an unusable link: Today of the current household, no request, nothing to reset.
const openToday = () => router.push({ name: "today" });
</script>

<template>
  <BasePage :title="t('invites.join.title')">
    <BaseState v-if="status === 'loading'" type="loading" />
    <template v-else-if="status === 'ready'">
      <h2 class="text-h5 mb-2" data-testid="join-household">
        {{ preview.householdName }}
      </h2>
      <p>{{ t("invites.join.invitedBy", { name: preview.invitedBy }) }}</p>
      <p class="mb-4">
        {{
          t("invites.join.validUntil", { date: formatDate(preview.expiresAt) })
        }}
      </p>
      <template v-if="preview.alreadyMember">
        <p class="mb-4" data-testid="join-already-member">
          {{ t("invites.join.alreadyMember") }}
        </p>
        <v-btn
          v-if="!message?.final"
          color="primary"
          min-height="44"
          :loading="pending"
          data-testid="join-open-today"
          @click="enter"
        >
          {{ t("invites.join.openToday") }}
        </v-btn>
      </template>
      <v-btn
        v-else-if="!message?.final"
        color="primary"
        min-height="44"
        :loading="pending"
        data-testid="join-button"
        @click="enter"
      >
        {{ t("invites.join.join") }}
      </v-btn>
    </template>
    <template v-if="message">
      <BaseState
        type="error"
        :message="t(message.key)"
        :reason="message.reason"
        data-testid="join-message"
      />
      <v-btn
        v-if="status === 'failed' && !message.final"
        color="primary"
        min-height="44"
        data-testid="join-retry"
        @click="loadPreview"
      >
        {{ t("invites.join.retry") }}
      </v-btn>
      <v-btn
        v-else-if="message.final && household.currentId"
        variant="tonal"
        min-height="44"
        data-testid="join-go-today"
        @click="openToday"
      >
        {{ t("invites.join.goToday") }}
      </v-btn>
    </template>
  </BasePage>
</template>
