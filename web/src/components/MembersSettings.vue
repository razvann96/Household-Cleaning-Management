<script setup>
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { reasonOfStatus } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import MemberActionDialog from "@/components/MemberActionDialog.vue";
import { useMembersStore } from "@/stores/members.js";

const { t } = useI18n();
const members = useMembersStore();

const action = ref(null); // { kind, member } shown in the dialog
const dialogOpen = ref(false);

onMounted(() => members.load());

const own = computed(() =>
  members.members.find((member) => member.uid === members.ownUid),
);
// The API answers 409 for a sole member's Leave (R6).
const isSole = computed(() => members.members.length === 1);

function ask(kind, member) {
  action.value = { kind, member };
  dialogOpen.value = true;
}
</script>

<template>
  <template v-if="members.state !== 'idle'">
    <h2 class="text-h6 mb-2">{{ t("members.title") }}</h2>
    <BaseState v-if="members.state === 'loading'" type="loading" />
    <template v-else-if="members.state === 'error'">
      <BaseState
        type="error"
        :message="t('members.loadError')"
        :reason="reasonOfStatus(members.errorStatus)"
      />
      <v-btn
        color="primary"
        min-height="44"
        data-testid="members-retry"
        @click="members.load()"
      >
        {{ t("members.retry") }}
      </v-btn>
    </template>
    <template v-else>
      <v-list class="mb-2" data-testid="members-list">
        <v-list-item
          v-for="member in members.members"
          :key="member.uid"
          :data-testid="`member-${member.uid}`"
        >
          <!-- The actions wrap below the name on a 360px phone (VUE-6). -->
          <div class="d-flex flex-wrap align-center ga-2">
            <div class="d-flex flex-wrap align-center ga-2 flex-grow-1">
              <span>{{ member.name }}</span>
              <v-chip size="small" data-testid="member-role">
                {{ t(`members.role.${member.role}`) }}
              </v-chip>
              <v-chip
                v-if="member.uid === members.ownUid"
                size="small"
                color="primary"
                data-testid="member-you"
              >
                {{ t("members.you") }}
              </v-chip>
            </div>
            <!-- Owner only, on other members' rows (R2, R3). -->
            <div
              v-if="members.isOwner && member.uid !== members.ownUid"
              class="d-flex flex-wrap ga-2"
            >
              <v-btn
                variant="tonal"
                min-height="44"
                :aria-label="t('members.transfer.label', { name: member.name })"
                :data-testid="`transfer-${member.uid}`"
                @click="ask('transfer', member)"
              >
                {{ t("members.transfer.action") }}
              </v-btn>
              <v-btn
                variant="tonal"
                color="error"
                min-height="44"
                :aria-label="t('members.remove.label', { name: member.name })"
                :data-testid="`remove-${member.uid}`"
                @click="ask('remove', member)"
              >
                {{ t("members.remove.action") }}
              </v-btn>
            </div>
          </div>
        </v-list-item>
      </v-list>
      <v-btn
        variant="tonal"
        color="error"
        min-height="44"
        :disabled="isSole || !own"
        data-testid="leave"
        @click="ask('leave', own)"
      >
        {{ t("members.leave.action") }}
      </v-btn>
      <p v-if="isSole" class="mt-2" data-testid="leave-sole-note">
        {{ t("members.leave.soleNote") }}
      </p>
    </template>
    <MemberActionDialog v-model="dialogOpen" :action="action" />
  </template>
</template>
