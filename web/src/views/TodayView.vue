<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { failureMessage, reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import FreshnessLine from "@/components/FreshnessLine.vue";
import LiveChip from "@/components/LiveChip.vue";
import PostponeDialog from "@/components/PostponeDialog.vue";
import RoomCheckoffDialog from "@/components/RoomCheckoffDialog.vue";
import TodayAway from "@/components/TodayAway.vue";
import TodayNotice from "@/components/TodayNotice.vue";
import TodayPlanList from "@/components/TodayPlanList.vue";
import { useLivePlan } from "@/liveUpdates.js";
import { completionBody } from "@/planActions.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";

const { t } = useI18n();
const plan = usePlanStore();
const household = useHouseholdStore();
const { status: liveStatus } = useLivePlan(); // a top-level ref, so the template unwraps it

const message = ref(null); // { type: "error" | "info" | "success", key, reason? }
// What the snackbar names and takes back (TodayNotice).
const done = ref(null);
const snackbar = ref(false);
const noticeKey = ref(0);
const postponing = ref(null); // the chore the postpone dialog is for
const postponeOpen = ref(false);
const roomOpen = ref(false);

// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(plan.state));
const empty = computed(
  () => !plan.plan?.chores?.length && !plan.plan?.later?.length,
);

onMounted(() => plan.load());

// A removal exit or a switch keeps this view mounted: the message and the open snackbar belong
// to the household that was left. An alert of a request still running is skipped in onRecord and
// in TodayNotice.
watch(
  () => household.currentId,
  () => {
    message.value = null;
    snackbar.value = false; // its Undo and Add photo act for the household that was left
  },
);

function showNotice(what) {
  done.value = what;
  noticeKey.value += 1; // remounts the snackbar, restarting its timer
  snackbar.value = true;
}

function onRoomSaved(saved) {
  message.value = null;
  showNotice(saved);
}

async function onRecord(chore, action, until) {
  message.value = null;
  // The 403 of a removal changes currentId inside the request, before this catch runs (F3).
  const householdId = household.currentId;
  try {
    const body = completionBody(action, plan.plan.day, until);
    const completion = await plan.complete(chore, body);
    if (completion) {
      showNotice({ completion, action, until });
    }
  } catch (error) {
    if (household.currentId !== householdId) {
      return; // the error belongs to the household that was left
    }
    const already = error?.status === 409;
    const day = action === "yesterday" ? "yesterday" : "today";
    message.value = already
      ? { type: "info", key: `today.alreadyRecorded.${day}` }
      : failureMessage("today.error.complete", error);
  }
}

// Postpone needs a day first; the dialog sends it back through onRecord.
function onAction(chore, action) {
  if (action === "postponed") {
    postponing.value = chore;
    postponeOpen.value = true;
  } else {
    onRecord(chore, action);
  }
}
</script>

<template>
  <BasePage :title="t('pages.today.title')">
    <BaseState v-if="loading" type="loading" />
    <template v-else-if="plan.state === 'error'">
      <BaseState
        type="error"
        :message="t('today.error.load')"
        :reason="reasonOfStatus(plan.errorStatus)"
      />
      <v-btn min-height="44" data-testid="plan-retry" @click="plan.load()">
        {{ t("today.retry") }}
      </v-btn>
    </template>
    <template v-else>
      <LiveChip :status="liveStatus" class="mb-4 mr-2" />
      <v-btn
        variant="tonal"
        min-height="44"
        class="mb-4"
        data-testid="room-open"
        @click="roomOpen = true"
      >
        {{ t("today.room.open") }}
      </v-btn>
      <v-btn
        variant="tonal"
        min-height="44"
        class="mb-4 ml-2"
        :to="{ name: 'calendar' }"
        data-testid="calendar-open"
      >
        {{ t("calendar.open") }}
      </v-btn>
      <!-- Above the empty state too: a Done or Undo on the last chore can fail (R7, R8). -->
      <!-- No icon: the app loads no icon font; the text carries the meaning. -->
      <v-alert
        v-if="message"
        :type="message.type"
        :icon="false"
        variant="tonal"
        class="mb-4"
        data-testid="plan-message"
      >
        {{ t(message.key) }} {{ message.reason && t(message.reason) }}
      </v-alert>
      <!-- Every loaded plan, away and empty too; none without a scheduled chore (R4, R5). -->
      <FreshnessLine
        v-if="plan.plan.freshness"
        :freshness="plan.plan.freshness"
        home
      />
      <!-- An away plan has no chores: before the empty state (R6). load(), not refresh(): a failed
           reload shows the error state with Retry, never a stale away state. -->
      <TodayAway
        v-if="plan.plan.away"
        :away="plan.plan.away"
        :day="plan.plan.day"
        @back="plan.load()"
      />
      <BaseState v-else-if="empty" type="empty" :message="t('today.empty')" />
      <TodayPlanList
        v-else
        @done="(chore) => onRecord(chore, 'done')"
        @record="onAction"
      />
    </template>
    <!-- Outside the state branches: a refresh never unmounts them (R6). -->
    <PostponeDialog
      v-model="postponeOpen"
      :chore="postponing"
      :day="plan.plan?.day"
      @postpone="(until) => onRecord(postponing, 'postponed', until)"
    />
    <RoomCheckoffDialog v-model="roomOpen" @saved="onRoomSaved" />
    <TodayNotice
      v-model="snackbar"
      :done="done"
      :notice-key="noticeKey"
      @message="(next) => (message = next)"
    />
  </BasePage>
</template>
