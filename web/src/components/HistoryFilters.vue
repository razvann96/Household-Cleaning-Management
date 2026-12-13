<script setup>
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useChoresStore } from "@/stores/chores.js";
import { useHistoryStore } from "@/stores/history.js";
import { useMembersStore } from "@/stores/members.js";
import { useRoomsStore } from "@/stores/rooms.js";

// The History filters: a room, a person or a chore, one at a time (D116). The URL holds the filter,
// so this component only shows it and emits the wanted one ({ key, value }) or null.
const props = defineProps({
  filter: { type: Object, default: null },
});

const emit = defineEmits(["change"]);

const { t } = useI18n();
const rooms = useRoomsStore();
// The history store also reads the household, but the members store owns the member names (VUE-2).
const members = useMembersStore();
const chores = useChoresStore();
const history = useHistoryStore();

// A failed load leaves its select empty; the list and the other filters still work.
onMounted(() => {
  rooms.load();
  members.load();
});

const valueOf = (key) =>
  props.filter?.key === key ? props.filter.value : null;

// The current value stays selectable and readable when it is not among the options.
function withCurrent(items, value) {
  return value && !items.some((item) => item.value === value)
    ? [...items, { title: t("history.filter.unknown"), value }]
    : items;
}

const roomItems = computed(() =>
  withCurrent(
    rooms.rooms.map(({ id, name }) => ({ title: name, value: id })),
    valueOf("roomId"),
  ),
);
const personItems = computed(() =>
  withCurrent(
    members.members.map(({ uid, name }) => ({
      title: name ?? t("history.filter.noName"),
      value: uid,
    })),
    valueOf("uid"),
  ),
);

// The chore's current title when the chores store has it (coming from the Room page), else the
// copy on a loaded completion (D61), else a generic text.
const choreTitle = computed(() => {
  const id = valueOf("choreId");
  const loaded = history.state === "loaded" && history.completions[0];
  return (
    chores.chores.find((chore) => chore.id === id)?.title ??
    (loaded ? loaded.chore.title : null) ??
    t("history.filter.someChore")
  );
});

function pick(key, value) {
  emit("change", value ? { key, value } : null);
}
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2 mb-4">
    <v-select
      :model-value="valueOf('roomId')"
      :items="roomItems"
      :label="t('history.filter.room')"
      density="comfortable"
      clearable
      hide-details
      class="filter"
      data-testid="history-room"
      @update:model-value="(id) => pick('roomId', id)"
    />
    <v-select
      :model-value="valueOf('uid')"
      :items="personItems"
      :label="t('history.filter.person')"
      density="comfortable"
      clearable
      hide-details
      class="filter"
      data-testid="history-person"
      @update:model-value="(uid) => pick('uid', uid)"
    />
    <!-- close-label is a message key: Vuetify's vue-i18n adapter translates it. -->
    <v-chip
      v-if="filter?.key === 'choreId'"
      closable
      close-label="history.filter.clearChore"
      class="chore-chip"
      data-testid="history-chore-chip"
      @click:close="emit('change', null)"
    >
      {{ t("history.filter.chore", { title: choreTitle }) }}
    </v-chip>
  </div>
</template>

<style scoped>
/* One per line at 360px, side by side when there is room (VUE-6). */
.filter {
  flex: 1 1 12rem;
  min-width: 12rem;
}
/* The close button is the chip's only control: a 44px target (VUE-6). The chip clips its content
   (overflow: hidden), so the chip itself is 44px high, or the target would be cut to its height. */
.chore-chip {
  --v-chip-height: 44px;
}
.chore-chip :deep(.v-chip__close) {
  min-width: 44px;
  min-height: 44px;
}
/* The clear icon is the only way to clear a select (VUE-6): 24px glyph, 44px target. The click
   handler is on the icon, so the padding enlarges what it catches. Its wrapper clips (overflow:
   hidden), so the box stays in the layout, centred in the 48px comfortable field. */
.filter :deep(.v-field__clearable .v-icon) {
  box-sizing: content-box;
  padding: 10px;
}
</style>
