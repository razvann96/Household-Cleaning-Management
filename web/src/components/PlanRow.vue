<script setup>
import { useI18n } from "vue-i18n";
import { DUE_ICONS, iconOf, UI_ICONS } from "@/icons.js";

defineProps({
  chore: { type: Object, required: true },
  pending: { type: Boolean, default: false },
});

const emit = defineEmits(["done", "record"]);

const { t } = useI18n();

// As in ChoreRow: the text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning" };

// The other states of a check-off, behind ⋮ so Done stays one tap (D96).
const ACTIONS = ["partial", "skipped", "postponed", "yesterday"];
</script>

<template>
  <v-card
    tag="li"
    variant="flat"
    color="surface-light"
    rounded="lg"
    border
    class="pa-3 mb-2"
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
      <v-btn
        color="primary"
        variant="tonal"
        min-height="44"
        :disabled="pending"
        :loading="pending"
        :prepend-icon="UI_ICONS.done"
        :aria-label="t('today.doneLabel', { title: chore.title })"
        data-testid="done"
        @click="emit('done')"
      >
        {{ t("today.done") }}
      </v-btn>
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn
            v-bind="menu"
            :icon="UI_ICONS.menu"
            variant="text"
            width="44"
            height="44"
            :disabled="pending"
            :aria-label="t('rooms.chore.actionsLabel', { title: chore.title })"
            data-testid="plan-actions"
          />
        </template>
        <v-list>
          <v-list-item
            v-for="action in ACTIONS"
            :key="action"
            min-height="44"
            :data-testid="`plan-${action}`"
            @click="emit('record', action)"
          >
            {{ t(`today.actions.${action}`) }}
          </v-list-item>
        </v-list>
      </v-menu>
    </div>
    <div class="text-body-2 text-medium-emphasis">
      {{ chore.room?.name }} ·
      {{ t("rooms.chore.minutes", { n: chore.minutes }) }}
    </div>
  </v-card>
</template>
