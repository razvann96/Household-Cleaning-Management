<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { reasonOf } from "@/apiErrors.js";
import { SUPPORTED_LOCALES, setLocale } from "@/i18n";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

const { locale, t } = useI18n();
const auth = useAuthStore();
const household = useHouseholdStore();
const saveFailed = ref(false);
const reason = ref(null); // the reason key of the failed save

// In the script, not the template: the template unwraps refs, and setLocale needs the ref itself.
// The save lives here, never in a watch, so the profile's language applied at sign-in sends nothing.
// Signed out (the sign-in page), the choice stays in this browser only (D17).
async function choose(code) {
  if (code === locale.value) {
    return;
  }
  setLocale(locale, code);
  if (!auth.user || household.state !== "loaded") {
    return;
  }
  try {
    await household.updateProfile({ locale: code });
  } catch (error) {
    reason.value = reasonOf(error); // before the snackbar opens, so it never shows without one
    saveFailed.value = true; // the UI keeps the new language; the next load applies the stored one
  }
}
</script>

<template>
  <div
    role="group"
    :aria-label="t('common.language')"
    class="language-switcher"
  >
    <button
      v-for="code in SUPPORTED_LOCALES"
      :key="code"
      type="button"
      :lang="code"
      :aria-pressed="locale === code"
      @click="choose(code)"
    >
      {{ code.toUpperCase() }}
    </button>
    <v-snackbar v-model="saveFailed" :timeout="5000">
      {{ t("pages.settings.preferences.languageError") }}
      {{ reason && t(reason) }}
    </v-snackbar>
  </div>
</template>

<style scoped>
.language-switcher {
  display: inline-flex;
  gap: 0.25rem;
}

button {
  min-width: 44px;
  min-height: 44px;
  border: 1px solid currentColor;
  border-radius: 0.375rem;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

/* Bold text and a filled background in theme colours (R8): the active language does not rely on colour alone. */
button[aria-pressed="true"] {
  font-weight: bold;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}
</style>
