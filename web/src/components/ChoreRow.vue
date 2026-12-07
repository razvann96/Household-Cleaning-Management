<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  chore: { type: Object, required: true },
  timezone: { type: String, default: null },
});

const emit = defineEmits(["edit", "delete"]);

const { t, locale } = useI18n();

// The text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning", upcoming: undefined };

// A fixed rule shows a generic text until chores-fixed-rule-form formats the rule (R8).
const recurrence = computed(() => {
  const { recurrence: rule } = props.chore;
  if (rule?.type === "once" || rule?.type === "fixed") {
    return t(`rooms.chore.${rule.type}`);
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
</script>

<template>
  <li class="py-2">
    <div class="d-flex flex-wrap align-center ga-2">
      <span class="text-body-1 font-weight-medium">{{ chore.title }}</span>
      <v-chip
        v-if="chore.due"
        size="small"
        :color="DUE_COLORS[chore.due]"
        data-testid="due-badge"
      >
        {{ t(`rooms.due.${chore.due}`) }}
      </v-chip>
      <v-spacer />
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            icon
            variant="text"
            width="44"
            height="44"
            :aria-label="t('rooms.chore.actionsLabel', { title: chore.title })"
            data-testid="chore-actions"
          >
            <span aria-hidden="true">⋮</span>
          </v-btn>
        </template>
        <v-list>
          <v-list-item
            min-height="44"
            data-testid="edit-chore"
            @click="emit('edit')"
          >
            {{ t("rooms.chore.edit") }}
          </v-list-item>
          <v-list-item
            min-height="44"
            data-testid="delete-chore"
            @click="emit('delete')"
          >
            {{ t("rooms.actions.delete") }}
          </v-list-item>
        </v-list>
      </v-menu>
    </div>
    <div class="text-body-2 text-medium-emphasis">
      {{ t("rooms.chore.minutes", { n: chore.minutes }) }} ·
      {{ t("rooms.chore.effort", { n: chore.effort }) }}
      <template v-if="recurrence"> · {{ recurrence }}</template>
      · {{ lastDone }}
    </div>
  </li>
</template>
