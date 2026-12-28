<script setup>
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import ChoreFilters from "@/components/ChoreFilters.vue";
import ChoreSortBuilder from "@/components/ChoreSortBuilder.vue";
import ChoreDeleteDialog from "@/components/ChoreDeleteDialog.vue";
import ChoreFormDialog from "@/components/ChoreFormDialog.vue";
import ChoreRow from "@/components/ChoreRow.vue";
import { filterChores, parseFilters, withFilters } from "@/choreFilters.js";
import { formatSort, parseSort, sortChores } from "@/choreSort.js";
import { UI_ICONS } from "@/icons.js";
import { useChoresStore } from "@/stores/chores.js";

// The chores section of the Room page: the filtered, sorted list with its sort builder and filters,
// Add chore, the add/edit dialog and the delete dialog.
const props = defineProps({
  room: { type: Object, required: true },
});

// The room is fixed on this page, so it is neither a sort key nor offered by the builder.
const ROOM_SORT_KEYS = ["due", "importance", "minutes"];
const HIDDEN_KEYS = ["room"];

const { t, locale } = useI18n();
const chores = useChoresStore();
const router = useRouter();
const route = useRoute();
const criteria = computed(() => parseSort(route.query.sort, ROOM_SORT_KEYS));
// `room` is fixed by the page: a `room` in the URL is neither read nor changed.
const filters = computed(() => ({ ...parseFilters(route.query), room: null }));
const inRoom = computed(() => chores.byRoom(props.room.id));
const shown = computed(() =>
  sortChores(
    filterChores(inRoom.value, filters.value),
    criteria.value,
    locale.value,
  ),
);
const formOpen = ref(false);
const selected = ref(null); // the chore being edited; null means add
const deleteOpen = ref(false);
const toDelete = ref(null); // kept after close, so the title stays during the leave transition
const rows = new Map(); // chore id -> ChoreRow instance; a v-for ref array does not keep the order
const setRow = (id, row) => (row ? rows.set(id, row) : rows.delete(id));
const addButton = ref(null);
let deletedIndex = -1;
let openerId = null; // the chore whose ⋮ opened the delete dialog

// Replace, not push: a sort change adds no history entry (D119).
function setCriteria(next) {
  router.replace({ query: { ...route.query, sort: formatSort(next) } });
}

// Replace, not push, as for the sort. withFilters drops `room`, so it is put back.
function setFilters(next) {
  const query = withFilters(route.query, { ...next, room: null });
  if (route.query.room !== undefined) {
    query.room = route.query.room;
  }
  router.replace({ query });
}
const clearFilters = () => setFilters({ assignee: null, due: [] });

function openForm(chore = null) {
  selected.value = chore;
  formOpen.value = true;
}

function openDelete(chore) {
  deletedIndex = shown.value.findIndex((c) => c.id === chore.id);
  openerId = chore.id;
  toDelete.value = chore;
  deleteOpen.value = true;
}

// Cancel, Escape or an outside click: the ⋮ that opened the dialog is still there (R4).
// After a delete its row is gone, so focusAfterDelete moves the focus instead (R5).
watch(deleteOpen, async (open) => {
  if (open) {
    return;
  }
  await nextTick();
  rows.get(openerId)?.focusMenu();
});

// The ⋮ that opened the dialog left with its row (KI-chore-delete-ui-1): next, else previous, else Add chore.
async function focusAfterDelete() {
  await nextTick();
  const list = shown.value;
  const next = list[deletedIndex] ?? list[deletedIndex - 1];
  if (next && rows.has(next.id)) {
    rows.get(next.id).focusMenu();
  } else {
    addButton.value?.$el.focus();
  }
}

// Push, not replace: Back returns to this room (R6).
function openHistory(chore) {
  router.push({ name: "history", query: { choreId: chore.id } });
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("rooms.sections.chores") }}</h2>
  <template v-if="inRoom.length">
    <ChoreSortBuilder
      :model-value="criteria"
      :exclude="HIDDEN_KEYS"
      @update:model-value="setCriteria"
    />
    <ChoreFilters
      hide-room
      :model-value="filters"
      @update:model-value="setFilters"
    />
    <template v-if="shown.length === 0">
      <p data-testid="room-filters-empty">
        {{ t("pages.chores.filter.noMatch") }}
      </p>
      <v-btn
        variant="tonal"
        min-height="44"
        data-testid="filters-clear"
        @click="clearFilters"
      >
        {{ t("pages.chores.filter.clear") }}
      </v-btn>
    </template>
    <ul v-else class="plain-list">
      <ChoreRow
        v-for="chore in shown"
        :key="chore.id"
        :ref="(row) => setRow(chore.id, row)"
        :chore="chore"
        :timezone="chores.timezone"
        @edit="openForm(chore)"
        @delete="openDelete(chore)"
        @history="openHistory(chore)"
      />
    </ul>
  </template>
  <p v-else>{{ t("rooms.noChores") }}</p>
  <v-btn
    ref="addButton"
    variant="tonal"
    min-height="44"
    class="mt-2"
    :prepend-icon="UI_ICONS.add"
    data-testid="add-chore"
    @click="openForm()"
  >
    {{ t("rooms.chore.add") }}
  </v-btn>
  <!-- Always mounted, outside the list's v-if: the open watch runs on the first open too, and
       the delete dialog stays when the last row goes. A chore save or delete never reloads the
       chores store, so this branch stays shown while a dialog is open. -->
  <ChoreFormDialog v-model="formOpen" :room="room" :chore="selected" />
  <ChoreDeleteDialog
    v-model="deleteOpen"
    :chore="toDelete"
    @deleted="focusAfterDelete"
  />
</template>
