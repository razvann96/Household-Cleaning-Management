<script setup>
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { ApiError, get } from "@/api/http.js";
import { failureMessage, reasonOf } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import InstallCard from "@/components/InstallCard.vue";
import OnboardingTickList from "@/components/OnboardingTickList.vue";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";

// Same limit as checkName in api/src/validation/households.js (MAX_NAME_LENGTH there).
const MAX_NAME_LENGTH = 60;

const { t, te, locale } = useI18n();
const router = useRouter();
const household = useHouseholdStore();
const rooms = useRoomsStore();
const chores = useChoresStore();

const templates = ref([]);
const loadState = ref("loading"); // loading | loaded | error
const loadReason = ref(""); // the reason key of a failed templates load
const selected = ref(null);
const name = ref("");
const nameError = ref(null); // a translation key, shown next to the field
const message = ref(null); // { type, key, reason } of a failed create, shown under the form
const pending = ref(false);
// What the tick list reports: the `exclude` to send and the rooms it keeps (null: no tree yet).
const tick = ref({ exclude: null, rooms: null });
const noRoom = computed(() => tick.value.rooms === 0);

const nameErrors = computed(() =>
  nameError.value ? [t(nameError.value)] : [],
);

// The API lists the templates in ID order (KI-chore-catalog-api-1): smallest home first (R5).
onMounted(async () => {
  try {
    const list = await get("/catalog/templates");
    templates.value = [...list].sort(
      (a, b) => a.roomTypes.length - b.roomTypes.length,
    );
    loadState.value = "loaded";
  } catch (error) {
    loadReason.value = reasonOf(error);
    loadState.value = "error";
  }
});

const templateName = (id) =>
  te(`catalog.templates.${id}`) ? t(`catalog.templates.${id}`) : id;

function choose(id) {
  if (id !== selected.value) {
    // the new panel (:key) remounts and reports again; the same card keeps its panel and its state
    tick.value = { exclude: null, rooms: null };
  }
  selected.value = id;
  name.value = templateName(id);
  nameError.value = null;
  message.value = null;
}

// Same rule as checkName in the API (VUE-7); used on blur and on Save.
function checkName() {
  const trimmed = name.value.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= MAX_NAME_LENGTH;
  nameError.value = valid ? null : "onboarding.error.name";
  return valid;
}

async function submit() {
  // :loading only blocks clicks; Enter in the field submits again (a duplicate household).
  if (pending.value || noRoom.value) {
    return;
  }
  if (!checkName()) {
    return;
  }
  const trimmed = name.value.trim();
  pending.value = true;
  nameError.value = null;
  message.value = null;
  try {
    await household.create({
      name: trimmed,
      templateId: selected.value,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: locale.value,
      ...(tick.value.exclude && { exclude: tick.value.exclude }),
    }); // R7
    rooms.reset(); // the previous household's data never shows (R8)
    chores.reset();
    await router.push({ name: "rooms" });
  } catch (error) {
    // The API's field message is developer text (VUE-5): show the translated one.
    if (error instanceof ApiError && error.fields.name) {
      nameError.value = "onboarding.error.name";
    } else {
      // 409, other 400s (also fields.exclude, a template changed meanwhile), network (R9)
      message.value = failureMessage("onboarding.error.create", error);
    }
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <BasePage :title="t('onboarding.title')">
    <v-btn
      v-if="household.currentId"
      to="/rooms"
      variant="text"
      min-height="44"
      class="mb-4"
      data-testid="onboarding-back"
    >
      {{ t("onboarding.back") }}
    </v-btn>
    <p class="mb-4">{{ t("onboarding.intro") }}</p>
    <InstallCard class="mb-4" />
    <BaseState v-if="loadState === 'loading'" type="loading" />
    <BaseState
      v-else-if="loadState === 'error'"
      type="error"
      :message="t('onboarding.error.templates')"
      :reason="loadReason"
    />
    <!-- No templates: no cards and no form; joining by invite is the other way in (R8). -->
    <template v-else-if="templates.length === 0">
      <BaseState type="empty" :message="t('onboarding.empty')" />
      <p class="text-center" data-testid="onboarding-invite-hint">
        {{ t("onboarding.emptyHint") }}
      </p>
    </template>
    <template v-else>
      <v-row>
        <v-col
          v-for="template in templates"
          :key="template.id"
          cols="12"
          sm="4"
        >
          <!-- A div card, not a button: a <button> may not hold the title's div. -->
          <v-card
            role="button"
            tabindex="0"
            min-height="44"
            :aria-pressed="selected === template.id"
            :variant="selected === template.id ? 'tonal' : 'outlined'"
            :data-testid="`template-${template.id}`"
            @click="choose(template.id)"
            @keydown.enter.prevent="choose(template.id)"
            @keydown.space.prevent="choose(template.id)"
          >
            <v-card-title>{{ templateName(template.id) }}</v-card-title>
            <v-card-subtitle class="pb-3">
              {{ t("onboarding.rooms", template.roomTypes.length) }}
            </v-card-subtitle>
          </v-card>
        </v-col>
      </v-row>
      <v-form v-if="selected" class="mt-6" @submit.prevent="submit">
        <v-text-field
          v-model="name"
          :label="t('onboarding.nameLabel')"
          :error-messages="nameErrors"
          data-testid="household-name"
          @blur="checkName"
        />
        <OnboardingTickList
          :key="selected"
          :template-id="selected"
          @change="tick = $event"
        />
        <p v-if="noRoom" role="status" class="mb-4">
          {{ t("onboarding.customise.noRoom") }}
        </p>
        <v-btn
          type="submit"
          color="primary"
          size="large"
          :loading="pending"
          :disabled="noRoom"
          data-testid="create-household"
        >
          {{ t("onboarding.create") }}
        </v-btn>
        <BaseState
          v-if="message"
          type="error"
          :message="t(message.key)"
          :reason="message.reason"
        />
      </v-form>
    </template>
  </BasePage>
</template>
