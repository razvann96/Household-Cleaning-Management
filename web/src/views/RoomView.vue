<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { reasonOfStatus } from "@/apiErrors.js";
import { applianceLabel } from "@/applianceLabel.js";
import ApplianceDeleteDialog from "@/components/ApplianceDeleteDialog.vue";
import ApplianceFormDialog from "@/components/ApplianceFormDialog.vue";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import FreshnessLine from "@/components/FreshnessLine.vue";
import LiveChip from "@/components/LiveChip.vue";
import RoomAppliances from "@/components/RoomAppliances.vue";
import RoomCheckoffDialog from "@/components/RoomCheckoffDialog.vue";
import RoomChores from "@/components/RoomChores.vue";
import RoomDeleteDialog from "@/components/RoomDeleteDialog.vue";
import RoomFormDialog from "@/components/RoomFormDialog.vue";
import TodayNotice from "@/components/TodayNotice.vue";
import catalog from "@/i18n/locales/catalog/en.json";
import { freshnessOf } from "@/freshness.js";
import { iconOf, UI_ICONS } from "@/icons.js";
import { useLiveLists } from "@/liveUpdates.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";

const route = useRoute();
const { t, te } = useI18n();
const rooms = useRoomsStore();
const chores = useChoresStore();
const household = useHouseholdStore();
const { status: liveStatus } = useLiveLists(
  () => rooms.state === "loaded" && chores.state === "loaded",
);
const checkoffOpen = ref(false);
const message = ref(null); // { type, key, reason? } of an undo failure
const done = ref(null); // what the snackbar names and takes back (TodayNotice)
const snackbar = ref(false);
const noticeKey = ref(0);
const renameOpen = ref(false);
const deleteOpen = ref(false);
// True from the delete request until the navigation: the room is gone, the page is not "not found" (R8).
const leaving = ref(false);
const applianceFormOpen = ref(false);
const selected = ref(null); // the appliance being renamed; null means add
const deleteApplianceOpen = ref(false);
// The appliance being deleted; kept after the close, so the leave transition keeps its title.
const toDelete = ref(null);

const states = computed(() => [rooms.state, chores.state]);
const room = computed(() => rooms.roomById(route.params.roomId));
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(
  () =>
    states.value.some((state) => state === "idle" || state === "loading") ||
    (leaving.value && !room.value),
);
const failed = computed(() => states.value.includes("error"));
// The rooms failure first: without the rooms the page has nothing to show.
const failReason = computed(() =>
  reasonOfStatus(
    rooms.state === "error" ? rooms.errorStatus : chores.errorStatus,
  ),
);
const notFound = computed(
  () =>
    states.value.every((state) => state === "loaded") &&
    !room.value &&
    !leaving.value,
);
// Never the not-found title before both lists are loaded.
const title = computed(
  () =>
    room.value?.name ??
    (notFound.value ? t("rooms.notFound.title") : t("pages.rooms.title")),
);

// The room is known to exist only after the rooms load, so both start together.
onMounted(() => {
  rooms.load();
  chores.load();
});

// A switch keeps this page mounted: the message and the snackbar belong to the household left (D232).
watch(
  () => household.currentId,
  () => {
    message.value = null;
    snackbar.value = false;
  },
);

// completeRoom has refreshed the plan; the chores list is this page's data.
function onSaved(saved) {
  message.value = null;
  done.value = saved;
  noticeKey.value += 1; // remounts the snackbar, restarting its timer
  snackbar.value = true;
  chores.refresh();
}

const label = (appliance) => applianceLabel(appliance, { t, te });

// A room holds each catalog type at most once (the API answers 409).
const freeTypes = computed(() =>
  Object.keys(catalog.catalog.appliances).filter(
    (type) => !room.value?.appliances?.some((item) => item.type === type),
  ),
);

function openForm(appliance = null) {
  selected.value = appliance;
  applianceFormOpen.value = true;
}

function openDelete(appliance) {
  toDelete.value = appliance;
  deleteApplianceOpen.value = true;
}
</script>

<template>
  <BasePage :title="title" :icon="room ? iconOf('room', room.type) : ''">
    <!-- Outside the state branches: on "not found" too (R5). -->
    <LiveChip :status="liveStatus" class="mb-4 mr-2" />
    <BaseState v-if="loading" type="loading" />
    <BaseState
      v-else-if="failed"
      type="error"
      :message="t('rooms.error.load')"
      :reason="failReason"
    />
    <template v-else-if="notFound">
      <BaseState type="empty" :message="t('rooms.notFound.message')" />
      <v-btn to="/rooms" min-height="44">{{ t("rooms.notFound.back") }}</v-btn>
    </template>
    <template v-else>
      <div class="d-flex flex-wrap ga-2 mb-4">
        <v-btn
          variant="text"
          min-height="44"
          :prepend-icon="UI_ICONS.checkoff"
          data-testid="room-checkoff"
          @click="checkoffOpen = true"
        >
          {{ t("rooms.actions.checkoff") }}
        </v-btn>
        <v-btn
          variant="text"
          min-height="44"
          :prepend-icon="UI_ICONS.rename"
          data-testid="rename-room"
          @click="renameOpen = true"
        >
          {{ t("rooms.actions.rename") }}
        </v-btn>
        <v-btn
          variant="text"
          min-height="44"
          :prepend-icon="UI_ICONS.delete"
          data-testid="delete-room"
          @click="deleteOpen = true"
        >
          {{ t("rooms.actions.delete") }}
        </v-btn>
      </div>
      <v-alert
        v-if="message"
        :type="message.type"
        :icon="false"
        variant="tonal"
        class="mb-4"
        data-testid="room-message"
      >
        {{ t(message.key) }} {{ message.reason && t(message.reason) }}
      </v-alert>
      <FreshnessLine :freshness="freshnessOf(chores.byRoom(room.id))" />
      <RoomAppliances
        :room="room"
        :can-add="freeTypes.length > 0"
        @add="openForm()"
        @rename="openForm"
        @delete="openDelete"
      />

      <RoomChores :room="room" />
    </template>
    <!-- Outside the state branches: a chores reload, as after a 409 on a room or an
         appliance delete, does not close them (R7).
         The title and the rows read the stores, so a rename shows at once (R4). -->
    <template v-if="room">
      <RoomCheckoffDialog
        v-model="checkoffOpen"
        :room-id="room.id"
        @saved="onSaved"
      />
      <TodayNotice
        v-model="snackbar"
        :done="done"
        :notice-key="noticeKey"
        @message="(next) => (message = next)"
        @undone="chores.refresh()"
      />
      <RoomFormDialog v-model="renameOpen" :room="room" />
      <RoomDeleteDialog
        v-model="deleteOpen"
        :room="room"
        @deleting="leaving = $event"
      />
      <!-- An add reloads the chores, which shows the loading branch while the dialog submits. -->
      <ApplianceFormDialog
        v-model="applianceFormOpen"
        :room="room"
        :appliance="selected"
        :label="selected ? label(selected) : ''"
        :types="freeTypes"
      />
      <!-- Always mounted, as ApplianceFormDialog, so the open watch and after-enter run on the first open too. -->
      <ApplianceDeleteDialog
        v-model="deleteApplianceOpen"
        :room="room"
        :appliance="toDelete"
        :label="toDelete ? label(toDelete) : ''"
      />
    </template>
  </BasePage>
</template>
