<script setup>
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useRoomsStore } from "@/stores/rooms.js";

const { t, te } = useI18n();
const rooms = useRoomsStore();
const chores = useChoresStore();

// "idle" counts as loading: the first render runs before onMounted calls load().
const loading = computed(() => ["idle", "loading"].includes(rooms.state));

// The card chore counts need the chores; a failure there does not hide the rooms.
onMounted(() => {
  rooms.load();
  chores.load();
});

const typeLabel = (type) =>
  te(`catalog.roomTypes.${type}`) ? t(`catalog.roomTypes.${type}`) : type;
</script>

<template>
  <BasePage :title="t('pages.rooms.title')">
    <BaseState v-if="loading" type="loading" />
    <BaseState
      v-else-if="rooms.state === 'error'"
      type="error"
      :message="t('rooms.error.load')"
    />
    <BaseState
      v-else-if="rooms.rooms.length === 0"
      type="empty"
      :message="t('rooms.empty')"
    />
    <v-row v-else>
      <v-col v-for="room in rooms.rooms" :key="room.id" cols="12" sm="6" md="4">
        <v-card :to="`/rooms/${room.id}`" min-height="44">
          <v-card-title>{{ room.name }}</v-card-title>
          <v-card-subtitle>{{ typeLabel(room.type) }}</v-card-subtitle>
          <v-card-text>
            {{ t("rooms.card.appliances", room.appliances?.length ?? 0) }}
            <template v-if="chores.state === 'loaded'">
              · {{ t("rooms.card.chores", chores.byRoom(room.id).length) }}
            </template>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </BasePage>
</template>
