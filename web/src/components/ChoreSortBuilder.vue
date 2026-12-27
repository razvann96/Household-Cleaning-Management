<script setup>
import { computed, useId } from "vue";
import { useI18n } from "vue-i18n";
import { SORT_KEYS } from "@/choreSort.js";

// The criteria in priority order; every change emits a new array (JS-8).
const criteria = defineModel({ type: Array, required: true });
// Keys the page cannot use (the Room page has a fixed room): Add does not offer them.
const props = defineProps({ exclude: { type: Array, default: () => [] } });

const { t } = useI18n();
const captionId = useId();

const label = (key) => t(`pages.chores.sort.keys.${key}`);
// Each key at most once (R6): Add offers only the keys not in use.
const free = computed(() =>
  SORT_KEYS.filter(
    (key) =>
      !props.exclude.includes(key) &&
      !criteria.value.some((c) => c.key === key),
  ),
);

function toggle(index) {
  criteria.value = criteria.value.map((c, i) =>
    i === index ? { ...c, desc: !c.desc } : c,
  );
}

function remove(index) {
  criteria.value = criteria.value.filter((_, i) => i !== index);
}

function add(key) {
  criteria.value = [...criteria.value, { key, desc: false }];
}
</script>

<template>
  <div
    role="group"
    :aria-labelledby="captionId"
    class="d-flex flex-wrap align-center ga-2 mb-4"
  >
    <span :id="captionId" class="text-body-2">{{
      t("pages.chores.sort.label")
    }}</span>
    <div
      v-for="(criterion, index) in criteria"
      :key="criterion.key"
      class="d-flex align-center"
    >
      <v-btn
        variant="tonal"
        min-height="44"
        :aria-label="
          t('pages.chores.sort.toggle', {
            key: label(criterion.key),
            direction: t(
              `pages.chores.sort.${criterion.desc ? 'desc' : 'asc'}`,
            ),
          })
        "
        :data-testid="`sort-toggle-${criterion.key}`"
        @click="toggle(index)"
      >
        {{ index + 1 }}. {{ label(criterion.key) }}
        <span aria-hidden="true" class="ml-1">{{
          criterion.desc ? "↓" : "↑"
        }}</span>
      </v-btn>
      <!-- The last criterion stays: the list is never empty, so the default never comes back unannounced. -->
      <v-btn
        variant="text"
        width="44"
        height="44"
        min-width="44"
        :disabled="criteria.length === 1"
        :aria-label="
          t('pages.chores.sort.remove', { key: label(criterion.key) })
        "
        :data-testid="`sort-remove-${criterion.key}`"
        @click="remove(index)"
      >
        <span aria-hidden="true">×</span>
      </v-btn>
    </div>
    <v-menu>
      <template #activator="{ props: menu }">
        <v-btn
          v-bind="menu"
          variant="text"
          min-height="44"
          :disabled="free.length === 0"
          data-testid="sort-add"
        >
          <span aria-hidden="true" class="mr-1">+</span>
          {{ t("pages.chores.sort.add") }}
        </v-btn>
      </template>
      <v-list>
        <v-list-item
          v-for="key in free"
          :key="key"
          min-height="44"
          :data-testid="`sort-add-${key}`"
          @click="add(key)"
        >
          {{ label(key) }}
        </v-list-item>
      </v-list>
    </v-menu>
  </div>
</template>
