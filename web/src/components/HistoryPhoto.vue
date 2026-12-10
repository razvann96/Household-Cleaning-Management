<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { loadPhoto } from "@/photos.js";
import { useHouseholdStore } from "@/stores/household.js";

// A completion's photo in History: a thumbnail loaded when the row comes into view, full size in
// a dialog (R5, R6). The bytes need the token, so they come as a blob through the API (D145).
// TODO(TD-completion-photo-ui-1): the ⋮ menu with Add photo, Replace and Remove (R7–R9) comes in history-photo-actions.
const props = defineProps({
  completion: { type: Object, required: true }, // with `photo`
});

const { t } = useI18n();
const household = useHouseholdStore();
const root = ref(null);
const url = ref(null);
const open = ref(false);
const title = computed(() => props.completion.chore.title);
let observer = null;
let loads = 0; // the latest load; an older one's late answer is dropped

// Revokes the current URL before keeping the next, so no blob outlives its use (R10).
function setUrl(next) {
  if (url.value) {
    URL.revokeObjectURL(url.value);
  }
  url.value = next;
}

// A failed load leaves the disabled placeholder; the next visit loads again.
async function load() {
  loads += 1;
  const current = loads;
  try {
    const blob = await loadPhoto(household.currentId, props.completion);
    if (current === loads) {
      setUrl(URL.createObjectURL(blob));
    }
  } catch {
    // no thumbnail: nothing else depends on it
  }
}

onMounted(() => {
  if (!("IntersectionObserver" in window)) {
    load(); // an old browser loads at once
    return;
  }
  observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      observer = null;
      load();
    }
  });
  observer.observe(root.value);
});

// A reused row (same completion ID after a reload) with a newer photo; the API's string compares.
watch(
  () => props.completion.photo?.uploadedAt,
  () => {
    if (loads > 0) {
      load();
    }
  },
);

onBeforeUnmount(() => {
  observer?.disconnect();
  loads += 1; // a load still running keeps no URL
  setUrl(null);
});
</script>

<template>
  <div ref="root">
    <button
      type="button"
      class="thumb"
      :disabled="!url"
      :aria-label="t('photo.open', { title })"
      data-testid="photo-thumb"
      @click="open = true"
    >
      <img v-if="url" :src="url" alt="" />
    </button>
    <v-dialog v-model="open" max-width="720">
      <v-card>
        <v-card-text class="pa-2">
          <img
            :src="url"
            :alt="t('photo.alt', { title })"
            class="full"
            data-testid="photo-full"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            min-height="44"
            data-testid="photo-close"
            @click="open = false"
          >
            {{ t("photo.close") }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.thumb {
  display: block;
  width: 56px;
  height: 56px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface-variant));
  cursor: pointer;
}
.thumb:disabled {
  cursor: default;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.full {
  display: block;
  max-width: 100%;
  max-height: 80vh;
  margin: 0 auto;
  object-fit: contain;
}
</style>
