<script setup>
import { useI18n } from "vue-i18n";
import { SUPPORTED_LOCALES, setLocale } from "@/i18n";

const { locale, t } = useI18n();

// In the script, not the template: the template unwraps refs, and setLocale needs the ref itself.
function choose(code) {
  setLocale(locale, code);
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

/* Bold text and a filled background: the active language does not rely on colour alone. */
button[aria-pressed="true"] {
  font-weight: bold;
  background: #1f2937;
  color: #ffffff;
}
</style>
