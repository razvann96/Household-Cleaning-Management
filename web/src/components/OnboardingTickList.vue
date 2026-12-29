<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";
import { reasonOf } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import { allIds, buildTree, countKept, excludeOf } from "@/onboardingTree.js";

const props = defineProps({
  templateId: { type: String, required: true },
});
// `exclude` for the POST body (null: nothing unticked or no tree); `rooms` the kept rooms (null: no tree).
const emit = defineEmits(["change"]);

const { t } = useI18n();

const state = ref("loading"); // loading | loaded | error
const reason = ref("");
const template = ref(null); // the template document; titles are computed so a language switch relabels
const selected = ref([]);
let loadCount = 0;

const names = {
  room: (type, n) => {
    const name = t(`catalog.roomTypes.${type}`);
    return n > 1 ? t("onboarding.customise.roomN", { name, n }) : name;
  },
  appliance: (type) => t(`catalog.appliances.${type}`),
  chore: (id) => t(`catalog.chores.${id}`),
};
const tree = computed(() =>
  template.value ? buildTree(template.value, names) : [],
);
const kept = computed(() =>
  state.value === "loaded"
    ? countKept(tree.value, excludeOf(tree.value, new Set(selected.value)))
    : null,
);
const count = computed(() =>
  kept.value
    ? t("onboarding.customise.count", {
        rooms: t("onboarding.customise.rooms", kept.value.rooms),
        chores: t("onboarding.customise.chores", kept.value.chores),
      })
    : "",
);

async function load() {
  const current = ++loadCount; // an answer after a Retry or unmount is dropped
  state.value = "loading";
  try {
    const loaded = await get(`/catalog/templates/${props.templateId}`);
    if (current !== loadCount) {
      return;
    }
    template.value = loaded;
    selected.value = allIds(tree.value);
    state.value = "loaded";
  } catch (error) {
    if (current === loadCount) {
      reason.value = reasonOf(error);
      state.value = "error";
    }
  }
}

// While there is no tree the parent creates the whole template (R8).
watch(
  [state, selected],
  () =>
    emit("change", {
      exclude:
        state.value === "loaded"
          ? excludeOf(tree.value, new Set(selected.value))
          : null,
      rooms: kept.value?.rooms ?? null,
    }),
  { immediate: true },
);
onMounted(load);
onUnmounted(() => {
  loadCount += 1;
});
</script>

<template>
  <v-expansion-panels class="mb-4">
    <v-expansion-panel data-testid="tick-panel">
      <v-expansion-panel-title>
        <span>{{ t("onboarding.customise.title") }}</span>
        <span v-if="count" class="ml-2 text-medium-emphasis">{{ count }}</span>
      </v-expansion-panel-title>
      <v-expansion-panel-text eager>
        <BaseState v-if="state === 'loading'" type="loading" />
        <template v-else-if="state === 'error'">
          <BaseState
            type="error"
            :message="t('onboarding.customise.error')"
            :reason="reason"
          />
          <v-btn min-height="44" variant="text" @click="load">
            {{ t("onboarding.retry") }}
          </v-btn>
        </template>
        <v-treeview
          v-else
          v-model:selected="selected"
          :items="tree"
          select-strategy="classic"
          selectable
          item-value="id"
          item-title="title"
          open-on-click
          data-testid="tick-tree"
        />
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>
