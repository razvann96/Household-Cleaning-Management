<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  completion: { type: Object, required: true },
  timezone: { type: String, required: true },
});

const { t, locale } = useI18n();

// One line of details; the room copy may be null and minutes show only when some were spent.
const details = computed(() => {
  const { room, by, status, minutes, doneAt } = props.completion;
  const time = new Intl.DateTimeFormat(locale.value, {
    timeStyle: "short",
    timeZone: props.timezone,
  }).format(new Date(doneAt));
  return [
    room?.name,
    by.name,
    t(`history.status.${status}`),
    minutes > 0 ? t("history.minutes", { n: minutes }) : null,
    time,
  ]
    .filter(Boolean)
    .join(" · ");
});
</script>

<template>
  <v-card
    tag="li"
    variant="flat"
    color="surface-light"
    rounded="lg"
    border
    class="pa-3 mb-2"
    data-testid="history-row"
  >
    <div class="text-body-1">{{ completion.chore.title }}</div>
    <div class="text-body-2 text-medium-emphasis">{{ details }}</div>
  </v-card>
</template>
