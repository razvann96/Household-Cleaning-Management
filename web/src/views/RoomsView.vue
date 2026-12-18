<script setup>
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { reasonOfStatus } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import HomeFreshness from "@/components/HomeFreshness.vue";
import LiveChip from "@/components/LiveChip.vue";
import RoomFormDialog from "@/components/RoomFormDialog.vue";
import { freshnessOf } from "@/freshness.js";
import { iconOf, UI_ICONS } from "@/icons.js";
import { useLiveLists } from "@/liveUpdates.js";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const { t, te } = useI18n();
const router = useRouter();
const rooms = useRoomsStore();
const chores = useChoresStore();
const formOpen = ref(false);
const { status: liveStatus } = useLiveLists(() => rooms.state === "loaded");

// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(rooms.state));

// The card chore counts need the chores; a failure there does not hide the rooms.
onMounted(() => {
  rooms.load();
  chores.load();
});

const typeLabel = (type) =>
  te(`catalog.roomTypes.${type}`) ? t(`catalog.roomTypes.${type}`) : type;

// The overdue and due-today counts of a room's chores; the text carries them, the edge only supports it.
function needOf(roomId) {
  const due = chores.byRoom(roomId).map((chore) => chore.due);
  const overdue = due.filter((value) => value === "overdue").length;
  const today = due.filter((value) => value === "today").length;
  const parts = [];
  if (overdue) {
    parts.push(t("rooms.card.overdue", overdue));
  }
  if (today) {
    parts.push(t("rooms.card.today", today));
  }
  return {
    text: parts.join(" · "),
    tone: overdue ? "overdue" : today ? "today" : null,
  };
}

// Keyed by room ID, once per render; no indicator until the chores are loaded (R6).
const needs = computed(() =>
  chores.state === "loaded"
    ? Object.fromEntries(rooms.rooms.map((room) => [room.id, needOf(room.id)]))
    : {},
);

// Room and home freshness, once per render; null until the chores are loaded (R7).
const freshness = computed(() => {
  if (chores.state !== "loaded") {
    return null;
  }
  const byRoom = Object.fromEntries(
    rooms.rooms.map((room) => [room.id, freshnessOf(chores.byRoom(room.id))]),
  );
  return {
    byRoom,
    home: freshnessOf(chores.chores), // over all scheduled chores, not an average of rooms (R6)
    attention: Object.values(byRoom).filter(
      (room) => room?.level === "attention",
    ).length,
  };
});

const scoreText = ({ percent, level }) =>
  t("rooms.freshness.score", {
    score: percent,
    level: t(`rooms.freshness.levels.${level}`),
  });

// The tint class of a scored room; none without a score (R3, R5).
const freshClass = (roomId) => {
  const room = freshness.value?.byRoom[roomId];
  return room ? ["fresh-tint", `fresh-${room.level}`] : [];
};
</script>

<template>
  <BasePage :title="t('pages.rooms.title')">
    <!-- Outside the state branches: with no rooms too (R4). -->
    <LiveChip :status="liveStatus" class="mb-4 mr-2" />
    <!-- Also with no rooms: the empty household gets its first one here (R2). -->
    <v-btn
      v-if="rooms.state === 'loaded'"
      color="primary"
      min-height="44"
      class="mb-4"
      :prepend-icon="UI_ICONS.add"
      data-testid="add-room"
      @click="formOpen = true"
    >
      {{ t("rooms.add") }}
    </v-btn>
    <!-- The new room's page lists its default chores: RoomView reloads them (R3). -->
    <RoomFormDialog
      v-model="formOpen"
      @saved="(room) => router.push(`/rooms/${room.id}`)"
    />
    <BaseState v-if="loading" type="loading" />
    <BaseState
      v-else-if="rooms.state === 'error'"
      type="error"
      :message="t('rooms.error.load')"
      :reason="reasonOfStatus(rooms.errorStatus)"
    />
    <BaseState
      v-else-if="rooms.rooms.length === 0"
      type="empty"
      :message="t('rooms.empty')"
    />
    <template v-else>
      <HomeFreshness
        v-if="freshness?.home"
        :freshness="freshness.home"
        :attention="freshness.attention"
      />
      <v-row>
        <v-col
          v-for="room in rooms.rooms"
          :key="room.id"
          cols="12"
          sm="6"
          md="4"
        >
          <v-card
            :to="`/rooms/${room.id}`"
            min-height="44"
            :class="[
              needs[room.id]?.tone && `need-${needs[room.id].tone}`,
              ...freshClass(room.id),
            ]"
          >
            <v-card-title class="d-flex align-center ga-2">
              <v-icon class="flex-shrink-0" :icon="iconOf('room', room.type)" />
              <!-- A long name ends in "…"; hover shows it whole (R1). -->
              <span
                class="text-truncate"
                :title="room.name"
                data-testid="room-card-name"
              >
                {{ room.name }}
              </span>
            </v-card-title>
            <v-card-subtitle>{{ typeLabel(room.type) }}</v-card-subtitle>
            <v-card-text>
              {{ t("rooms.card.appliances", room.appliances?.length ?? 0) }}
              <template v-if="chores.state === 'loaded'">
                · {{ t("rooms.card.chores", chores.byRoom(room.id).length) }}
              </template>
            </v-card-text>
            <v-card-text
              v-if="needs[room.id]?.tone"
              class="font-weight-medium pt-0"
              data-testid="room-need"
            >
              {{ needs[room.id].text }}
            </v-card-text>
            <v-card-text
              v-if="freshness"
              class="pt-0"
              data-testid="room-freshness"
            >
              {{
                freshness.byRoom[room.id]
                  ? scoreText(freshness.byRoom[room.id])
                  : t("rooms.freshness.none")
              }}
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </BasePage>
</template>

<style scoped>
/* The need edge supports the text; colour never carries the meaning alone (R6). */
.need-overdue {
  border-inline-start: 4px solid rgb(var(--v-theme-error));
}
.need-today {
  border-inline-start: 4px solid rgb(var(--v-theme-warning));
}
</style>
