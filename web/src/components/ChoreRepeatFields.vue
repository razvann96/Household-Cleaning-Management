<script setup>
import { useI18n } from "vue-i18n";

// The chore dialog's repeat fields; a fixed chore's schedule is shown, not edited.
const repeat = defineModel("repeat", { type: String, required: true });
const everyDays = defineModel("everyDays", { required: true });

defineProps({
  fixed: { type: Boolean, default: false },
  error: { type: String, default: null }, // everyDays' translation key
});

const { t } = useI18n();
</script>

<template>
  <p v-if="fixed" class="mb-4" data-testid="chore-fixed">
    {{ t("rooms.chore.form.repeat") }}: {{ t("rooms.chore.fixed") }}
  </p>
  <template v-else>
    <v-btn-toggle
      v-model="repeat"
      mandatory
      divided
      variant="outlined"
      class="mb-4"
      :aria-label="t('rooms.chore.form.repeat')"
    >
      <v-btn value="elastic" min-height="44" data-testid="chore-repeat-elastic">
        {{ t("rooms.chore.form.repeatElastic") }}
      </v-btn>
      <v-btn value="once" min-height="44" data-testid="chore-repeat-once">
        {{ t("rooms.chore.form.repeatOnce") }}
      </v-btn>
    </v-btn-toggle>
    <v-text-field
      v-if="repeat === 'elastic'"
      v-model="everyDays"
      type="number"
      :label="t('rooms.chore.form.everyDays')"
      :error-messages="error ? [t(error)] : []"
      data-testid="chore-days"
    />
  </template>
</template>
