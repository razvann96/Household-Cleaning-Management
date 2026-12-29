<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { failureMessage, reasonOfStatus } from "@/apiErrors.js";
import BaseState from "@/components/BaseState.vue";
import {
  defaultTicks,
  parseMinutes,
  roomBody,
  roomsOf,
} from "@/roomCheckoff.js";
import { useChoresStore } from "@/stores/chores.js";
import { usePlanStore } from "@/stores/plan.js";
import { svgIcon } from "@/svgIcon.js";

const props = defineProps({
  modelValue: { type: Boolean, required: true },
  // A fixed room (the Room page): no select, its due chores ticked at once.
  roomId: { type: String, default: null },
});
const emit = defineEmits(["update:modelValue", "saved"]);

const { t } = useI18n();
const chores = useChoresStore();
const plan = usePlanStore();

// As in ChoreRow: the text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning", upcoming: undefined };

// Vuetify draws its checkbox with font icons, and the app loads none (D32).
const BOX =
  "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z";
const boxIcon = svgIcon(BOX);
const checkedIcon = svgIcon(`${BOX}M8 12l3 3l5-6`);

const selectedId = ref(null);
const ticks = ref({}); // chore ID → "done" | "skipped"; an absent key is unticked
const minutes = ref("");
const minutesError = ref(null);
const error = ref(null); // { type, key, reason } of a failed save

// "idle" counts as loading: the dialog opens before load() sets the state.
const loading = computed(() => ["idle", "loading"].includes(chores.state));
const rooms = computed(() => roomsOf(chores.chores));
const roomChores = computed(() => chores.byRoom(selectedId.value));
const nothingTicked = computed(() => Object.keys(ticks.value).length === 0);

// Loaded at each opening, never on mount: the dialog is always mounted on Today (R2).
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      selectedId.value = props.roomId;
      ticks.value = {};
      minutes.value = "";
      minutesError.value = null;
      error.value = null;
      // A fixed room on a loaded list is ticked at once, without a reload (it would blank the Room page).
      const tickFixed = () => {
        if (props.roomId && props.modelValue) {
          ticks.value = defaultTicks(roomChores.value);
        }
      };
      if (props.roomId && chores.state === "loaded") {
        tickFixed();
      } else {
        chores.load().then(tickFixed);
      }
    }
  },
);

watch(selectedId, () => {
  ticks.value = defaultTicks(roomChores.value);
  minutesError.value = null;
  error.value = null;
});

// A newly ticked chore starts as Done (R5); unticking leaves it out of the request.
function tick(id, on) {
  const others = { ...ticks.value };
  delete others[id];
  ticks.value = on ? { ...others, [id]: "done" } : others;
}

function setStatus(id, status) {
  ticks.value = { ...ticks.value, [id]: status };
}

const close = () => emit("update:modelValue", false);

// Awaits the store, unlike PostponeDialog: on failure the dialog stays open with its ticks (R10).
async function save() {
  const parsed = parseMinutes(minutes.value);
  minutesError.value = parsed.error ? t("today.room.minutesRange") : null;
  if (parsed.error) {
    return; // no request (R6, VUE-7)
  }
  error.value = null;
  const room = rooms.value.find(({ id }) => id === selectedId.value);
  try {
    const answer = await plan.completeRoom(
      room.id,
      roomBody(ticks.value, parsed.value),
    );
    if (!answer) {
      return; // a request is already running (R7)
    }
    emit("saved", { room, answer });
    close();
  } catch (failure) {
    // The API's text is for developers (VUE-5): its minutes error shows translated by the field.
    if (failure?.fields?.minutes) {
      minutesError.value = t("today.room.minutesRange");
    } else {
      error.value = failureMessage("today.room.error.save", failure);
    }
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="480"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card :title="t('today.room.title')">
      <v-card-text>
        <BaseState v-if="loading" type="loading" />
        <template v-else-if="chores.state === 'error'">
          <BaseState
            type="error"
            :message="t('today.room.loadError')"
            :reason="reasonOfStatus(chores.errorStatus)"
          />
          <v-btn
            min-height="44"
            data-testid="room-retry"
            @click="chores.load()"
          >
            {{ t("today.retry") }}
          </v-btn>
        </template>
        <BaseState
          v-else-if="!rooms.length || (roomId && !roomChores.length)"
          type="empty"
          :message="t('today.room.noRooms')"
        />
        <template v-else>
          <v-select
            v-if="!roomId"
            v-model="selectedId"
            :items="rooms"
            item-title="name"
            item-value="id"
            :label="t('today.room.room')"
            data-testid="room-select"
          />
          <ul class="plain-list mb-4">
            <li
              v-for="chore in roomChores"
              :key="chore.id"
              class="d-flex flex-wrap align-center ga-2 py-1"
              data-testid="room-chore"
            >
              <v-checkbox
                class="room-check flex-grow-0"
                :label="chore.title"
                :model-value="chore.id in ticks"
                :true-icon="checkedIcon"
                :false-icon="boxIcon"
                color="primary"
                hide-details
                @update:model-value="(on) => tick(chore.id, on)"
              />
              <v-chip
                v-if="chore.due"
                size="small"
                :color="DUE_COLORS[chore.due]"
              >
                {{ t(`rooms.due.${chore.due}`) }}
              </v-chip>
              <v-btn-toggle
                v-if="chore.id in ticks"
                :model-value="ticks[chore.id]"
                mandatory
                divided
                variant="outlined"
                class="flex-wrap h-auto"
                role="group"
                :aria-label="
                  t('today.room.statusLabel', { title: chore.title })
                "
                @update:model-value="(status) => setStatus(chore.id, status)"
              >
                <v-btn value="done" min-height="44">
                  {{ t("today.done") }}
                </v-btn>
                <v-btn value="skipped" min-height="44">
                  {{ t("today.actions.skipped") }}
                </v-btn>
              </v-btn-toggle>
            </li>
          </ul>
          <v-text-field
            v-model="minutes"
            inputmode="numeric"
            :label="t('today.room.minutes')"
            :error-messages="minutesError ?? []"
            data-testid="room-minutes"
          />
          <v-alert
            v-if="error"
            type="error"
            :icon="false"
            variant="tonal"
            data-testid="room-error"
          >
            {{ t(error.key) }} {{ t(error.reason) }}
          </v-alert>
        </template>
      </v-card-text>
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn min-height="44" @click="close">
          {{ t("today.room.cancel") }}
        </v-btn>
        <v-btn
          color="primary"
          min-height="44"
          :disabled="nothingTicked || plan.roomPending"
          :loading="plan.roomPending"
          data-testid="room-save"
          @click="save"
        >
          {{ t("today.room.save") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
/* 44px touch target (VUE-6): Vuetify's checkbox is 40px, set inside its cascade layer. */
.room-check :deep(.v-selection-control) {
  --v-selection-control-size: 44px;
}
</style>
