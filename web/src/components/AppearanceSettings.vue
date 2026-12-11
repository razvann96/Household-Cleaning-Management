<script setup>
import { ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import { useTheme } from "vuetify";
import { reasonOf } from "@/apiErrors.js";
import { applyTheme } from "@/plugins/vuetify.js";
import { useHouseholdStore } from "@/stores/household.js";
import { DEFAULT_THEME, PALETTES, THEME_MODES } from "@/theme.js";

const { t } = useI18n();
const household = useHouseholdStore();
const vuetifyTheme = useTheme();
const ids = { palette: useId(), mode: useId() };
const PALETTE_NAMES = Object.keys(PALETTES);

// Once, at mount: SettingsView mounts this section only with the profile loaded.
const selected = ref({ ...DEFAULT_THEME, ...household.profile?.theme });
const pending = ref(false);
const reason = ref(null); // the reason key of a failed save

// The save lives here, never in a watch (D109): the theme applied at load sends nothing.
// The app changes at once; a failed save brings back the previous choice (R3, R5).
async function choose(part, value) {
  if (pending.value || selected.value[part] === value) {
    return;
  }
  const previous = { ...selected.value };
  selected.value = { ...previous, [part]: value };
  applyTheme(vuetifyTheme, selected.value);
  reason.value = null;
  pending.value = true;
  try {
    await household.updateProfile({ theme: { ...selected.value } });
  } catch (error) {
    selected.value = previous;
    applyTheme(vuetifyTheme, previous);
    reason.value = reasonOf(error);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("pages.settings.appearance.title") }}</h2>
  <div :id="ids.palette" class="text-body-2 mb-1">
    {{ t("pages.settings.appearance.palette") }}
  </div>
  <!-- The pressed style plus the name, never the colour alone, shows the choice (D172). -->
  <v-btn-toggle
    :model-value="selected.palette"
    mandatory
    divided
    variant="outlined"
    class="flex-wrap h-auto mb-4"
    role="group"
    :aria-labelledby="ids.palette"
    :disabled="pending"
  >
    <v-btn
      v-for="name in PALETTE_NAMES"
      :key="name"
      :value="name"
      min-height="44"
      :aria-pressed="selected.palette === name"
      :data-testid="`palette-${name}`"
      @click="choose('palette', name)"
    >
      {{ t(`pages.settings.appearance.palettes.${name}`) }}
    </v-btn>
  </v-btn-toggle>
  <div :id="ids.mode" class="text-body-2 mb-1">
    {{ t("pages.settings.appearance.mode") }}
  </div>
  <v-btn-toggle
    :model-value="selected.mode"
    mandatory
    divided
    variant="outlined"
    class="flex-wrap h-auto"
    role="group"
    :aria-labelledby="ids.mode"
    :disabled="pending"
  >
    <v-btn
      v-for="mode in THEME_MODES"
      :key="mode"
      :value="mode"
      min-height="44"
      :aria-pressed="selected.mode === mode"
      :data-testid="`mode-${mode}`"
      @click="choose('mode', mode)"
    >
      {{ t(`pages.settings.appearance.modes.${mode}`) }}
    </v-btn>
  </v-btn-toggle>
  <v-alert
    v-if="reason"
    type="error"
    variant="tonal"
    class="mt-4"
    data-testid="appearance-error"
  >
    {{ t("pages.settings.preferences.saveError") }} {{ t(reason) }}
  </v-alert>
</template>
