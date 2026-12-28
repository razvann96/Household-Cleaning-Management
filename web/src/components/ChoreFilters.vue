<script setup>
import { computed, useId } from "vue";
import { useI18n } from "vue-i18n";
import { DUE_STATES, POOL, roomOptions } from "@/choreFilters.js";
import { useAuthStore } from "@/stores/auth.js";
import { useChoresStore } from "@/stores/chores.js";

// The filters of the All chores page and the Room page: { room, assignee, due }. The URL holds them,
// so every change emits a new object (JS-8). The options come from the loaded chores and members: no
// request. The Room page fixes the room, so it passes hideRoom.
defineProps({ hideRoom: { type: Boolean, default: false } });
const filters = defineModel({ type: Object, required: true });

const { t, locale } = useI18n();
const chores = useChoresStore();
const auth = useAuthStore();
const captionId = useId();

// The current value stays selectable and readable when it is not among the options (R6).
function withCurrent(items, value) {
  return value && !items.some((item) => item.value === value)
    ? [...items, { title: t("history.filter.unknown"), value }]
    : items;
}

const roomItems = computed(() =>
  withCurrent(roomOptions(chores.chores, locale.value), filters.value.room),
);

// The shared pool first, then the members by name; the caller is marked as You (R2).
const assigneeItems = computed(() => {
  const collator = new Intl.Collator(locale.value);
  const members = Object.entries(chores.members)
    .map(([uid, { name }]) => {
      const title = name ?? t("history.filter.noName");
      return {
        value: uid,
        title:
          uid === auth.user?.uid
            ? t("pages.chores.filter.you", { name: title })
            : title,
      };
    })
    .sort((a, b) => collator.compare(a.title, b.title));
  return withCurrent(
    [{ value: POOL, title: t("rooms.chore.form.pool") }, ...members],
    filters.value.assignee,
  );
});

const dueLabel = (state) =>
  state === "none" ? t("pages.chores.filter.none") : t(`rooms.due.${state}`);

function change(key, value) {
  filters.value = { ...filters.value, [key]: value };
}
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2 mb-4">
    <v-select
      v-if="!hideRoom"
      :model-value="filters.room"
      :items="roomItems"
      :label="t('pages.chores.filter.room')"
      density="comfortable"
      clearable
      hide-details
      class="filter"
      data-testid="filter-room"
      @update:model-value="(room) => change('room', room)"
    />
    <v-select
      :model-value="filters.assignee"
      :items="assigneeItems"
      :label="t('pages.chores.filter.assignee')"
      density="comfortable"
      clearable
      hide-details
      class="filter"
      data-testid="filter-assignee"
      @update:model-value="(assignee) => change('assignee', assignee)"
    />
  </div>
  <div
    role="group"
    :aria-labelledby="captionId"
    class="d-flex flex-wrap align-center ga-2 mb-4"
  >
    <span :id="captionId" class="text-body-2">{{
      t("pages.chores.filter.due")
    }}</span>
    <!-- One-way binding: v-model on filters.due would change the parsed object and emit nothing. -->
    <v-chip-group
      :model-value="filters.due"
      multiple
      filter
      column
      @update:model-value="(due) => change('due', due)"
    >
      <!-- A group chip is a focusable span without a role or a pressed state (WCAG 4.1.2). -->
      <v-chip
        v-for="state in DUE_STATES"
        :key="state"
        :value="state"
        role="button"
        :aria-pressed="filters.due.includes(state)"
        class="due-chip"
        :data-testid="`filter-due-${state}`"
      >
        {{ dueLabel(state) }}
      </v-chip>
    </v-chip-group>
  </div>
</template>

<style scoped>
/* One per line at 360px, side by side when there is room (VUE-6). */
.filter {
  flex: 1 1 12rem;
  min-width: 12rem;
}
/* The clear icon is the only way to clear a select (VUE-6): 24px glyph, 44px target, as in
   HistoryFilters. */
.filter :deep(.v-field__clearable .v-icon) {
  box-sizing: content-box;
  padding: 10px;
}
/* Each chip is a toggle: a 44px target (VUE-6). */
.due-chip {
  --v-chip-height: 44px;
}
</style>
