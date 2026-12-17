<script setup>
import { useI18n } from "vue-i18n";

// The whole home's freshness and how many rooms need attention (R6). Not a card: it links nowhere.
defineProps({
  freshness: { type: Object, required: true }, // { percent, level } from freshnessOf
  attention: { type: Number, required: true },
});

const { t } = useI18n();
</script>

<template>
  <v-sheet
    tag="section"
    rounded="lg"
    border
    :class="['pa-4 mb-4 fresh-tint', `fresh-${freshness.level}`]"
    aria-labelledby="home-freshness-title"
    data-testid="home-freshness"
  >
    <h2 id="home-freshness-title" class="text-h6 mb-2">
      {{ t("rooms.freshness.home") }}
    </h2>
    <p class="font-weight-medium">
      {{
        t("rooms.freshness.score", {
          score: freshness.percent,
          level: t(`rooms.freshness.levels.${freshness.level}`),
        })
      }}
    </p>
    <p>{{ t("rooms.freshness.attention", attention) }}</p>
  </v-sheet>
</template>
