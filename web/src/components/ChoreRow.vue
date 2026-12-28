<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { fixedRuleText } from "@/fixedRule.js";
import { DUE_ICONS, iconOf, META_ICONS, UI_ICONS } from "@/icons.js";
// Imported, not global: ChoreRow.spec.js mounts the row without a router.
import { RouterLink } from "vue-router";

const props = defineProps({
  chore: { type: Object, required: true },
  timezone: { type: String, default: null },
  // The All chores page: no edit menu (editing stays on the Room page), importance and room shown.
  overview: { type: Boolean, default: false },
});

const emit = defineEmits(["edit", "delete", "history"]);

const { t, locale } = useI18n();

// A touch long-press opens the ⋮ menu (R1); the button stays the path for keyboard,
// screen readers and mouse, so the hold is touch-only on purpose.
const menuOpen = ref(false);
function openMenu() {
  menuOpen.value = true;
}

// The ⋮ button carries the menu's own activator ref, so the focus goes through the menu (RoomChores).
const actionsMenu = ref(null);
defineExpose({ focusMenu: () => actionsMenu.value?.activatorEl?.focus() });

// The text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning", upcoming: undefined };
const LEVEL_KEYS = { 1: "Low", 2: "Normal", 3: "High" };

const importance = computed(() => {
  const level = LEVEL_KEYS[props.chore.importance];
  return level
    ? t("pages.chores.importance", {
        level: t(`rooms.chore.form.importance${level}`),
      })
    : null;
});

// A fixed rule the form cannot edit keeps the generic text (R8).
const recurrence = computed(() => {
  const { recurrence: rule } = props.chore;
  if (rule?.type === "once") {
    return t("rooms.chore.once");
  }
  if (rule?.type === "fixed") {
    return fixedRuleText(rule.rule, locale.value, t) ?? t("rooms.chore.fixed");
  }
  if (rule?.type !== "elastic") {
    return null;
  }
  // The unit style gives "30 days" and "30 de zile" without plural rules.
  const interval = new Intl.NumberFormat(locale.value, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(rule.everyDays);
  return t("rooms.chore.every", { interval });
});

const lastDone = computed(() => {
  if (!props.chore.lastDoneAt) {
    return t("rooms.chore.neverDone");
  }
  const date = new Intl.DateTimeFormat(locale.value, {
    timeZone: props.timezone ?? undefined,
    dateStyle: "medium",
  }).format(new Date(props.chore.lastDoneAt));
  return t("rooms.chore.lastDone", { date });
});

// Each detail is its own item after an icon (R6); the key names the icon in META_ICONS.
const meta = computed(() =>
  [
    {
      key: "minutes",
      text: t("rooms.chore.minutes", { n: props.chore.minutes }),
    },
    { key: "effort", text: t("rooms.chore.effort", { n: props.chore.effort }) },
    recurrence.value && {
      key: props.chore.recurrence.type === "once" ? "once" : "repeat",
      text: recurrence.value,
    },
    { key: "lastDone", text: lastDone.value },
    props.overview &&
      importance.value && { key: "importance", text: importance.value },
  ].filter(Boolean),
);
</script>

<template>
  <v-card
    tag="li"
    variant="flat"
    color="surface-light"
    rounded="lg"
    border
    class="pa-3 mb-2"
    v-touch-hold="overview ? null : openMenu"
  >
    <div class="d-flex flex-wrap align-center ga-2">
      <v-icon
        :icon="iconOf('action', chore.action)"
        size="20"
        class="text-medium-emphasis"
        data-testid="chore-icon"
      />
      <span class="text-body-1 font-weight-medium">{{ chore.title }}</span>
      <v-chip
        v-if="chore.due"
        size="small"
        :color="DUE_COLORS[chore.due]"
        :prepend-icon="DUE_ICONS[chore.due]"
        data-testid="due-badge"
      >
        {{ t(`rooms.due.${chore.due}`) }}
      </v-chip>
      <v-spacer />
      <v-menu v-if="!overview" ref="actionsMenu" v-model="menuOpen">
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            :icon="UI_ICONS.menu"
            variant="text"
            width="44"
            height="44"
            :aria-label="t('rooms.chore.actionsLabel', { title: chore.title })"
            data-testid="chore-actions"
          />
        </template>
        <v-list>
          <v-list-item
            min-height="44"
            :prepend-icon="UI_ICONS.edit"
            data-testid="edit-chore"
            @click="emit('edit')"
          >
            {{ t("rooms.chore.edit") }}
          </v-list-item>
          <v-list-item
            min-height="44"
            :prepend-icon="UI_ICONS.delete"
            data-testid="delete-chore"
            @click="emit('delete')"
          >
            {{ t("rooms.actions.delete") }}
          </v-list-item>
          <v-list-item
            min-height="44"
            :prepend-icon="UI_ICONS.history"
            data-testid="chore-history"
            @click="emit('history')"
          >
            {{ t("nav.history") }}
          </v-list-item>
        </v-list>
      </v-menu>
    </div>
    <div
      class="d-flex flex-wrap align-center gc-4 gr-1 mt-1 text-body-2 text-medium-emphasis"
    >
      <!-- The icons are decorative (VIcon without a click is aria-hidden); the text carries the detail. -->
      <span
        v-for="item in meta"
        :key="item.key"
        class="d-inline-flex align-center ga-1"
        data-testid="chore-meta"
      >
        <v-icon :icon="META_ICONS[item.key]" size="16" />{{ item.text }}
      </span>
      <!-- Both links are 44px targets (VUE-6); the chip inside the room link is not a control, so none is nested (R7). -->
      <RouterLink
        v-if="overview && chore.room?.id"
        :to="{ name: 'room', params: { roomId: chore.room.id } }"
        class="detail-link"
        data-testid="chore-room"
      >
        <v-chip size="small" color="secondary" :prepend-icon="META_ICONS.room">
          {{ chore.room.name }}
        </v-chip>
      </RouterLink>
      <RouterLink
        v-if="overview"
        :to="{ name: 'history', query: { choreId: chore.id } }"
        class="detail-link"
        data-testid="chore-history-link"
      >
        <v-icon :icon="UI_ICONS.history" size="16" class="mr-1" />{{
          t("nav.history")
        }}
      </RouterLink>
    </div>
  </v-card>
</template>

<style scoped>
.detail-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-decoration: none;
}
</style>
