<script setup>
import { computed, ref, watch } from "vue";
import { useDisplay } from "vuetify";
import { useI18n } from "vue-i18n";
import { reasonOfStatus } from "@/apiErrors.js";
import { toDayKey } from "@/awayPeriod.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import CalendarToolbar from "@/components/CalendarToolbar.vue";
import {
  clampRange,
  eventsOf,
  firstWeekdayOf,
  mineOnly,
  rangeOf,
  stepFocus,
  titleOf,
  windowOf,
} from "@/calendarView.js";
import { DUE_ICONS, UI_ICONS } from "@/icons.js";
import { useAuthStore } from "@/stores/auth.js";
import { useCalendarStore } from "@/stores/calendar.js";

const { t, locale } = useI18n();
const { mobile } = useDisplay();
const auth = useAuthStore();
const calendar = useCalendarStore();

// Page state, not store state: each visit starts in the default view, on today, with Mine off (R2, R6).
const view = ref(mobile.value ? "week" : "month");
const browserToday = toDayKey(new Date());
const focus = ref(browserToday);
const mine = ref(false);

// The household's day once the API answered (D29); the browser's until then.
const today = computed(() => calendar.answer?.today ?? browserToday);
const firstWeekday = computed(() => firstWeekdayOf(locale.value));
const limits = computed(() => windowOf(today.value));
const visible = computed(() =>
  rangeOf(view.value, focus.value, firstWeekday.value),
);
const range = computed(() => clampRange(visible.value, limits.value));
const atStart = computed(() => visible.value.from <= limits.value.min);
const atEnd = computed(() => visible.value.to >= limits.value.max);
const title = computed(() =>
  titleOf(view.value, visible.value, focus.value, locale.value),
);
const loading = computed(() => ["idle", "loading"].includes(calendar.state));

// One source of loads: VCalendar's `change` fires on every mount, so it is not used. A view switch
// keeps the focus; a language switch can move the first weekday, and with it the range (R3, R9).
function load() {
  calendar.load(range.value.from, range.value.to);
}
watch(() => `${range.value.from}/${range.value.to}`, load, {
  immediate: true,
});

// Mine filters the loaded answer: no new request (R6).
const events = computed(() => {
  const answer = calendar.answer;
  if (!answer) {
    return [];
  }
  return eventsOf(mine.value ? mineOnly(answer, auth.user?.uid) : answer);
});

// Every focus change goes through here. A month step lands on the 1st and a clamped month still
// draws whole weeks, so the day can be outside the window; a later switch to the week or the day
// would then ask for a range the API refuses (R3). The window's nearest day is used instead.
function moveTo(day) {
  const { min, max } = limits.value;
  focus.value = day < min ? min : day > max ? max : day;
}

function openDay(day) {
  moveTo(day);
  view.value = "day";
}

// Done and overdue carry an icon, so the kind is not told by colour alone (R4).
const KIND_ICONS = {
  done: UI_ICONS.done,
  partial: UI_ICONS.done,
  overdue: DUE_ICONS.overdue,
};
</script>

<template>
  <BasePage :title="t('calendar.title')">
    <!-- Outside the state branches: an empty or failed period is never a dead end. -->
    <CalendarToolbar
      v-model:view="view"
      v-model:mine="mine"
      :title="title"
      :at-start="atStart"
      :at-end="atEnd"
      @prev="moveTo(stepFocus(view, focus, -1))"
      @today="moveTo(today)"
      @next="moveTo(stepFocus(view, focus, 1))"
    />
    <BaseState v-if="loading" type="loading" />
    <template v-else-if="calendar.state === 'error'">
      <BaseState
        type="error"
        :message="t('calendar.error')"
        :reason="reasonOfStatus(calendar.errorStatus)"
      />
      <v-btn min-height="44" data-testid="calendar-retry" @click="load">
        {{ t("calendar.retry") }}
      </v-btn>
    </template>
    <template v-else>
      <BaseState
        v-if="events.length === 0"
        type="empty"
        :message="t('calendar.empty')"
      />
      <!-- interval-count as a static string: a bound 0 falls back to 24 hourly rows (R2). -->
      <v-calendar
        :model-value="focus"
        @update:model-value="moveTo"
        :type="view"
        :events="events"
        :first-day-of-week="firstWeekday"
        :now="today"
        interval-count="0"
        :event-height="view === 'month' ? 24 : 44"
        @click:more="(nativeEvent, day) => openDay(day.date)"
      >
        <!-- Vuetify's own day button is 40px: this one is 44px (VUE-6, R5). -->
        <template #day-label="day">
          <v-btn
            icon
            variant="text"
            size="44"
            :active="day.present"
            :aria-label="t('calendar.openDay', { day: day.date })"
            :data-testid="`calendar-day-${day.date}`"
            @click="openDay(day.date)"
          >
            {{ day.day }}
          </v-btn>
        </template>
        <!-- A link, not click:event, so an entry is reachable by keyboard (R5). -->
        <template #event="{ event }">
          <RouterLink
            :to="{ name: 'room', params: { roomId: event.roomId } }"
            :data-kind="event.kind"
            class="calendar-entry d-flex align-center ga-1 h-100 px-1 text-truncate"
          >
            <v-icon
              v-if="KIND_ICONS[event.kind]"
              :icon="KIND_ICONS[event.kind]"
              size="16"
              :data-testid="`calendar-icon-${event.kind}`"
            />
            <span class="text-truncate">{{ event.name }}</span>
          </RouterLink>
        </template>
      </v-calendar>
    </template>
  </BasePage>
</template>

<style scoped>
.calendar-entry {
  color: inherit;
  text-decoration: none;
}
</style>
