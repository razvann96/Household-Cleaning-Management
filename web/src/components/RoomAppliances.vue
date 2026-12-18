<script setup>
import { useI18n } from "vue-i18n";
import { applianceLabel } from "@/applianceLabel.js";
import { iconOf, UI_ICONS } from "@/icons.js";

// The appliance section of the Room page: the chips, their Rename/Delete menu and Add.
// The dialogs stay in RoomView so a chores reload does not close them (room-view R7).
defineProps({
  room: { type: Object, required: true },
  canAdd: { type: Boolean, default: false },
});
const emit = defineEmits(["add", "rename", "delete"]);

const { t, te } = useI18n();
const label = (appliance) => applianceLabel(appliance, { t, te });
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("rooms.sections.appliances") }}</h2>
  <p v-if="!room.appliances?.length" class="mb-2">
    {{ t("rooms.noAppliances") }}
  </p>
  <div class="d-flex flex-wrap align-center ga-2 mb-6">
    <v-menu v-for="appliance in room.appliances" :key="appliance.type">
      <template #activator="{ props: menu }">
        <v-chip
          v-bind="menu"
          class="appliance-chip"
          :title="label(appliance)"
          :prepend-icon="iconOf('appliance', appliance.type)"
          :data-testid="`appliance-${appliance.type}`"
        >
          <span class="text-truncate">{{ label(appliance) }}</span>
        </v-chip>
      </template>
      <v-list>
        <v-list-item
          min-height="44"
          :prepend-icon="UI_ICONS.rename"
          data-testid="rename-appliance"
          @click="emit('rename', appliance)"
        >
          {{ t("rooms.actions.rename") }}
        </v-list-item>
        <v-list-item
          min-height="44"
          :prepend-icon="UI_ICONS.delete"
          data-testid="delete-appliance"
          @click="emit('delete', appliance)"
        >
          {{ t("rooms.actions.delete") }}
        </v-list-item>
      </v-list>
    </v-menu>
    <v-btn
      variant="tonal"
      min-height="44"
      :disabled="!canAdd"
      :prepend-icon="UI_ICONS.add"
      data-testid="add-appliance"
      @click="emit('add')"
    >
      {{ t("rooms.appliances.add") }}
    </v-btn>
  </div>
</template>

<style scoped>
.appliance-chip {
  min-height: 44px; /* touch target (VUE-6) */
  max-width: 100%; /* a long name is cut with "…" inside the page width (R2) */
}
/* Vuetify's content box is an inline-flex item; it must shrink for the span to truncate. */
.appliance-chip :deep(.v-chip__content) {
  min-width: 0;
}
</style>
