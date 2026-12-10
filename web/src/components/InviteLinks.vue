<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { ApiError } from "@/api/http.js";
import { failureMessage, reasonOfStatus } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import NewInviteLink from "@/components/NewInviteLink.vue";
import { useHouseholdStore } from "@/stores/household.js";
import { useInvitesStore } from "@/stores/invites.js";

const { t, locale } = useI18n();
const router = useRouter();
const household = useHouseholdStore();
const invites = useInvitesStore();

const created = ref(null); // { id, url, expiresAt } of the link created on this visit
const createMessage = ref(null); // { key, reason? } of a failed create
const creating = ref(false);
const revoking = ref(null); // the invite in the confirm dialog
const revokeMessage = ref(null);
const revokePending = ref(false);

onMounted(() => invites.load());

// An expiry is an instant, not a household calendar day: the browser's time zone (not D29).
const formatDate = (iso) =>
  new Intl.DateTimeFormat(locale.value, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

// Through the router, so the URL keeps the app's BASE_URL.
const joinUrl = (token) =>
  new URL(
    router.resolve({ name: "join", params: { token } }).href,
    window.location.origin,
  ).href;

async function create() {
  if (creating.value) {
    return;
  }
  creating.value = true;
  createMessage.value = null;
  try {
    const { id, token, expiresAt } = await invites.create();
    created.value = { id, url: joinUrl(token), expiresAt };
  } catch (error) {
    // 409: the 10-active-links cap (R7); 403, network and the rest give their reason.
    createMessage.value =
      error instanceof ApiError && error.status === 409
        ? { key: "invites.settings.limit" }
        : failureMessage("invites.settings.createError", error);
  } finally {
    creating.value = false;
  }
}

function askRevoke(invite) {
  revokeMessage.value = null;
  revoking.value = invite;
}

async function confirmRevoke() {
  if (revokePending.value) {
    return;
  }
  revokePending.value = true;
  revokeMessage.value = null;
  try {
    const { id } = revoking.value;
    await invites.revoke(id);
    if (created.value?.id === id) {
      created.value = null; // the shown URL no longer works
    }
    revoking.value = null;
  } catch (error) {
    revokeMessage.value = failureMessage("invites.settings.revokeError", error);
  } finally {
    revokePending.value = false;
  }
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("invites.settings.title") }}</h2>
  <template v-if="household.currentId">
    <BaseState
      v-if="invites.state === 'idle' || invites.state === 'loading'"
      type="loading"
    />
    <BaseState
      v-else-if="invites.state === 'error'"
      type="error"
      :message="t('invites.settings.loadError')"
      :reason="reasonOfStatus(invites.errorStatus)"
    />
    <p v-else-if="!invites.isOwner" data-testid="invites-member-note">
      {{ t("invites.settings.memberNote") }}
    </p>
    <template v-else>
      <p v-if="invites.invites.length === 0" data-testid="invites-empty">
        {{ t("invites.settings.empty") }}
      </p>
      <v-list v-else lines="two" class="mb-2" data-testid="invites-list">
        <v-list-item
          v-for="invite in invites.invites"
          :key="invite.id"
          :title="
            t('invites.settings.createdBy', { name: invite.createdBy.name })
          "
          :subtitle="
            t('invites.settings.expires', {
              date: formatDate(invite.expiresAt),
            })
          "
          data-testid="invite-row"
        >
          <template #append>
            <v-btn
              variant="text"
              color="error"
              min-height="44"
              :aria-label="
                t('invites.settings.revokeLabel', {
                  date: formatDate(invite.expiresAt),
                })
              "
              data-testid="revoke-invite"
              @click="askRevoke(invite)"
            >
              {{ t("invites.settings.revoke") }}
            </v-btn>
          </template>
        </v-list-item>
      </v-list>
      <v-btn
        color="primary"
        min-height="44"
        :loading="creating"
        data-testid="create-invite"
        @click="create"
      >
        {{ t("invites.settings.create") }}
      </v-btn>
      <BaseState
        v-if="createMessage"
        type="error"
        :message="t(createMessage.key)"
        :reason="createMessage.reason"
        data-testid="create-invite-error"
      />
      <NewInviteLink
        v-if="created"
        :key="created.id"
        :url="created.url"
        :valid-until="formatDate(created.expiresAt)"
        class="mt-4"
      />
    </template>
  </template>
  <v-dialog
    :model-value="!!revoking"
    max-width="480"
    @update:model-value="revoking = $event ? revoking : null"
  >
    <v-card :title="t('invites.settings.confirmTitle')">
      <v-card-text>
        <p>{{ t("invites.settings.confirmText") }}</p>
        <BaseState
          v-if="revokeMessage"
          type="error"
          :message="t(revokeMessage.key)"
          :reason="revokeMessage.reason"
        />
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn min-height="44" @click="revoking = null">
          {{ t("invites.settings.cancel") }}
        </v-btn>
        <v-btn
          color="error"
          min-height="44"
          :loading="revokePending"
          data-testid="confirm-revoke"
          @click="confirmRevoke"
        >
          {{ t("invites.settings.revoke") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
