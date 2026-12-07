<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import ChoreRow from "@/components/ChoreRow.vue";
import RoomDeleteDialog from "@/components/RoomDeleteDialog.vue";
import RoomFormDialog from "@/components/RoomFormDialog.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const route = useRoute();
const { t, te } = useI18n();
const rooms = useRoomsStore();
const chores = useChoresStore();
const renameOpen = ref(false);
const deleteOpen = ref(false);
// True from the delete request until the navigation: the room is gone, the page is not "not found" (R8).
const leaving = ref(false);

const states = computed(() => [rooms.state, chores.state]);
const room = computed(() => rooms.roomById(route.params.roomId));
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(
  () =>
    states.value.some((state) => state === "idle" || state === "loading") ||
    (leaving.value && !room.value),
);
const failed = computed(() => states.value.includes("error"));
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

// The given name, else the catalog name of the type, else the type itself.
function applianceLabel({ type, name }) {
  if (name) {
    return name;
  }
  return te(`catalog.appliances.${type}`)
    ? t(`catalog.appliances.${type}`)
    : type;
}
</script>

<template>
  <BasePage :title="title">
    <BaseState v-if="loading" type="loading" />
    <BaseState
      v-else-if="failed"
      type="error"
      :message="t('rooms.error.load')"
    />
    <template v-else-if="notFound">
      <BaseState type="empty" :message="t('rooms.notFound.message')" />
      <v-btn to="/rooms" min-height="44">{{ t("rooms.notFound.back") }}</v-btn>
    </template>
    <template v-else>
      <div class="d-flex ga-2 mb-4">
        <v-btn
          variant="text"
          min-height="44"
          data-testid="rename-room"
          @click="renameOpen = true"
        >
          {{ t("rooms.actions.rename") }}
        </v-btn>
        <v-btn
          variant="text"
          min-height="44"
          data-testid="delete-room"
          @click="deleteOpen = true"
        >
          {{ t("rooms.actions.delete") }}
        </v-btn>
      </div>
      <h2 class="text-h6 mb-2">{{ t("rooms.sections.appliances") }}</h2>
      <div v-if="room.appliances?.length" class="d-flex flex-wrap ga-2 mb-6">
        <v-chip v-for="appliance in room.appliances" :key="appliance.type">
          {{ applianceLabel(appliance) }}
        </v-chip>
      </div>
      <p v-else class="mb-6">{{ t("rooms.noAppliances") }}</p>

      <h2 class="text-h6 mb-2">{{ t("rooms.sections.chores") }}</h2>
      <ul v-if="chores.byRoom(room.id).length">
        <ChoreRow
          v-for="chore in chores.byRoom(room.id)"
          :key="chore.id"
          :chore="chore"
          :timezone="chores.timezone"
        />
      </ul>
      <p v-else>{{ t("rooms.noChores") }}</p>
    </template>
    <!-- Outside the state branches: a chores reload does not close them (R7).
         The title and the rows read the stores, so a rename shows at once (R4). -->
    <template v-if="room">
      <RoomFormDialog v-model="renameOpen" :room="room" />
      <RoomDeleteDialog
        v-model="deleteOpen"
        :room="room"
        @deleting="leaving = $event"
      />
    </template>
  </BasePage>
</template>
