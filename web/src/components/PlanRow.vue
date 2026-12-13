<script setup>
import { ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { DUE_ICONS, iconOf, UI_ICONS } from "@/icons.js";

const props = defineProps({
  chore: { type: Object, required: true },
  pending: { type: Boolean, default: false },
});

const emit = defineEmits(["done", "record"]);

const { t } = useI18n();

// As in ChoreRow: the text carries the meaning; the colour only supports it.
const DUE_COLORS = { overdue: "error", today: "warning" };

// The other states of a check-off, behind ⋮ so Done stays one tap (D96).
const ACTIONS = ["partial", "skipped", "postponed", "yesterday"];

// A touch long-press opens the ⋮ menu (R2); the buttons stay the path for keyboard,
// screen readers and mouse, so the hold is touch-only on purpose.
const menuOpen = ref(false);
function openMenu() {
  // R5: the check-off is still in progress.
  if (props.pending) {
    return;
  }
  menuOpen.value = true;
}

// Swipe right to record Done (R3). The drag picks an axis after the same 10 px the
// long-press tolerates, so a tap, a hold or a vertical scroll never moves the row (R4).
const SLOP = 10; // px before the drag picks an axis
const COMMIT = 0.4; // share of the row width that records Done (R3)
const content = useTemplateRef("content");
const offset = ref(0);
const dragging = ref(false);
let drag = null; // { x, y, axis: null | "x" | "y" } while a finger is down

function reset() {
  drag = null;
  dragging.value = false;
  offset.value = 0; // back in place, animated unless reduced motion (R4)
}

// One constant object: v-touch re-binds its listeners when it gets a new value,
// which would drop a swipe in progress on any re-render.
const SWIPE = {
  // Not passive, so a horizontal drag can stop the page from scrolling diagonally.
  options: { passive: false },
  start({ touchstartX, touchstartY }) {
    reset(); // no state left from a press that never ended
    // R5; an open menu owns the press.
    if (props.pending || menuOpen.value) {
      return;
    }
    drag = { x: touchstartX, y: touchstartY, axis: null };
    dragging.value = true;
  },
  move({ originalEvent, touchmoveX, touchmoveY }) {
    if (!drag || menuOpen.value) {
      return;
    }
    const dx = touchmoveX - drag.x;
    const dy = touchmoveY - drag.y;
    if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > SLOP) {
      // R4: a mostly vertical move is a scroll.
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (drag.axis !== "x") {
      return;
    }
    if (originalEvent.cancelable) {
      originalEvent.preventDefault();
    }
    offset.value = Math.max(0, dx); // R4: no leftward travel
  },
  end({ touchendX }) {
    const width = content.value?.clientWidth ?? 0;
    const swiped =
      drag?.axis === "x" &&
      !menuOpen.value &&
      !props.pending &&
      width > 0 &&
      touchendX - drag.x >= COMMIT * width;
    reset();
    if (swiped) {
      emit("done");
    }
  },
};
</script>

<template>
  <v-card
    tag="li"
    variant="flat"
    color="surface-light"
    rounded="lg"
    border
    class="mb-2"
    v-touch-hold="openMenu"
  >
    <!-- Decorative: the Done button stays the accessible control. -->
    <div
      v-if="offset > 0"
      class="swipe-backdrop bg-primary"
      aria-hidden="true"
      data-testid="swipe-backdrop"
    >
      <v-icon :icon="UI_ICONS.done" />{{ t("today.done") }}
    </div>
    <div
      ref="content"
      v-touch="SWIPE"
      class="swipe-content bg-surface-light pa-3"
      :class="{ dragging }"
      :style="{ transform: `translateX(${offset}px)` }"
      @touchcancel="reset"
    >
      <div class="d-flex flex-wrap align-center ga-2">
        <v-icon
          :icon="iconOf('action', chore.action)"
          size="20"
          class="text-medium-emphasis"
          data-testid="chore-icon"
        />
        <span class="text-body-1 font-weight-medium">{{ chore.title }}</span>
        <v-chip
          v-if="chore.due"
          size="small"
          :color="DUE_COLORS[chore.due]"
          :prepend-icon="DUE_ICONS[chore.due]"
          data-testid="due-badge"
        >
          {{ t(`rooms.due.${chore.due}`) }}
        </v-chip>
        <v-spacer />
        <!-- The press stops here: a slow tap on Done must record Done, not reach the row's long-press. -->
        <v-btn
          color="primary"
          variant="tonal"
          min-height="44"
          :disabled="pending"
          :loading="pending"
          :prepend-icon="UI_ICONS.done"
          :aria-label="t('today.doneLabel', { title: chore.title })"
          data-testid="done"
          @click="emit('done')"
          @touchstart.stop
        >
          {{ t("today.done") }}
        </v-btn>
        <v-menu v-model="menuOpen">
          <template #activator="{ props: menu }">
            <v-btn
              v-bind="menu"
              :icon="UI_ICONS.menu"
              variant="text"
              width="44"
              height="44"
              :disabled="pending"
              :aria-label="
                t('rooms.chore.actionsLabel', { title: chore.title })
              "
              data-testid="plan-actions"
            />
          </template>
          <v-list>
            <v-list-item
              v-for="action in ACTIONS"
              :key="action"
              min-height="44"
              :data-testid="`plan-${action}`"
              @click="emit('record', action)"
            >
              {{ t(`today.actions.${action}`) }}
            </v-list-item>
          </v-list>
        </v-menu>
      </div>
      <div class="text-body-2 text-medium-emphasis">
        {{ chore.room?.name }} ·
        {{ t("rooms.chore.minutes", { n: chore.minutes }) }}
      </div>
    </div>
  </v-card>
</template>

<style scoped>
.swipe-backdrop {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-inline: 16px;
}

.swipe-content {
  position: relative;
  /* The browser keeps vertical scrolling; horizontal drags are ours. */
  touch-action: pan-y;
  transition: transform 0.2s ease;
}

.swipe-content.dragging {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .swipe-content {
    transition: none;
  }
}
</style>
