<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";

// One tinted "N % · level" line: a room's on its page; with `home`, the whole home's on Today,
// linking to Rooms. No icon and no color prop: the text carries the level, and the default text
// colour keeps the checked contrast of the .fresh-* tints (D223).
const props = defineProps({
  freshness: { type: Object, default: null }, // { percent, level } from freshnessOf or the API
  home: { type: Boolean, default: false },
});

const { t } = useI18n();

const score = computed(
  () =>
    props.freshness &&
    t("rooms.freshness.score", {
      score: props.freshness.percent,
      level: t(`rooms.freshness.levels.${props.freshness.level}`),
    }),
);
</script>

<template>
  <v-card
    flat
    border
    rounded="lg"
    :class="[
      'pa-3 mb-4',
      freshness && ['fresh-tint', `fresh-${freshness.level}`],
    ]"
    :to="home ? { name: 'rooms' } : undefined"
    :min-height="home ? 44 : undefined"
    data-testid="freshness-line"
  >
    <p class="font-weight-medium ma-0">
      {{
        home
          ? t("rooms.freshness.homeLine", { score })
          : (score ?? t("rooms.freshness.none"))
      }}
    </p>
  </v-card>
</template>
