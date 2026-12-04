<script setup>
import { computed, onMounted } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import ChoreRow from "@/components/ChoreRow.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const route = useRoute();
const { t, te } = useI18n();
const rooms = useRoomsStore();
const chores = useChoresStore();

const states = computed(() => [rooms.state, chores.state]);
// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() =>
  states.value.some((state) => state === "idle" || state === "loading"),
);
const failed = computed(() => states.value.includes("error"));
const room = computed(() => rooms.roomById(route.params.roomId));
const notFound = computed(
  () => states.value.every((state) => state === "loaded") && !room.value,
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

// The stored shape is not fixed yet: a string, or { type, name } (rooms-write-api).
function applianceLabel(appliance) {
  if (appliance?.name) {
    return appliance.name;
  }
  const key = typeof appliance === "string" ? appliance : appliance?.type;
  return te(`catalog.appliances.${key}`) ? t(`catalog.appliances.${key}`) : key;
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
      <h2 class="text-h6 mb-2">{{ t("rooms.sections.appliances") }}</h2>
      <div v-if="room.appliances?.length" class="d-flex flex-wrap ga-2 mb-6">
        <v-chip v-for="(appliance, index) in room.appliances" :key="index">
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
  </BasePage>
</template>
