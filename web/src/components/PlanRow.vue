<script setup>
import { useI18n } from "vue-i18n";

defineProps({
  chore: { type: Object, required: true },
  pending: { type: Boolean, default: false },
});

const emit = defineEmits(["done"]);

const { t } = useI18n();

// As in ChoreRow: the text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning" };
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
      <v-btn
        color="primary"
        variant="tonal"
        min-height="44"
        :disabled="pending"
        :loading="pending"
        :aria-label="t('today.doneLabel', { title: chore.title })"
        data-testid="done"
        @click="emit('done')"
      >
        {{ t("today.done") }}
      </v-btn>
    </div>
    <div class="text-body-2 text-medium-emphasis">
      {{ chore.room?.name }} ·
      {{ t("rooms.chore.minutes", { n: chore.minutes }) }}
    </div>
  </li>
</template>
