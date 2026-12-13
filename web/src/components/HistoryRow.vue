<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import HistoryPhoto from "@/components/HistoryPhoto.vue";
import HistoryPhotoMenu from "@/components/HistoryPhotoMenu.vue";
import { canHavePhoto } from "@/photos.js";

const props = defineProps({
  completion: { type: Object, required: true },
  timezone: { type: String, required: true },
});
// A photo outcome ({ type, key, reason? }) for the page snackbar.
const emit = defineEmits(["message"]);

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
    by.name ?? t("account.formerMember"), // an author who deleted their account (R9)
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
    class="d-flex align-center ga-3 pa-3 mb-2"
    data-testid="history-row"
  >
    <div class="flex-grow-1">
      <div class="text-body-1">{{ completion.chore.title }}</div>
      <div class="text-body-2 text-medium-emphasis">{{ details }}</div>
    </div>
    <!-- Only a completion with a photo asks for one; the menu adds, replaces or removes it. -->
    <HistoryPhoto v-if="completion.photo" :completion="completion" />
    <HistoryPhotoMenu
      v-if="canHavePhoto(completion)"
      :completion="completion"
      @message="emit('message', $event)"
    />
  </v-card>
</template>
