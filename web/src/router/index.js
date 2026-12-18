import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

// Exported so tests use the real route table.
export const routes = [
  {
    path: "/",
    name: "today",
    component: () => import("../views/TodayView.vue"),
    meta: { requiresAuth: true },
  },
  {
    // One parent, so the Rooms link is active on a Room page too (KI-rooms-chores-views-1).
    path: "/rooms",
    meta: { requiresAuth: true },
    children: [
      {
        path: "",
        name: "rooms",
        component: () => import("../views/RoomsView.vue"),
      },
      {
        path: ":roomId",
        name: "room",
        component: () => import("../views/RoomView.vue"),
      },
    ],
  },
  {
    path: "/chores",
    name: "chores",
    component: () => import("../views/ChoresView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/calendar",
    name: "calendar",
    component: () => import("../views/CalendarView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/history",
    name: "history",
    component: () => import("../views/HistoryView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/settings",
    name: "settings",
    component: () => import("../views/SettingsView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/onboarding",
    name: "onboarding",
    component: () => import("../views/OnboardingView.vue"),
    meta: { requiresAuth: true, withoutHousehold: true },
  },
  {
    path: "/join/:token",
    name: "join",
    component: () => import("../views/JoinView.vue"),
    meta: { requiresAuth: true, withoutHousehold: true },
  },
  {
    path: "/sign-in",
    name: "sign-in",
    component: () => import("../views/SignInView.vue"),
  },
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    component: () => import("../views/NotFoundView.vue"),
  },
];

// Exported so tests add it to their own router (VUE-4).
export async function authGuard(to) {
  const auth = useAuthStore();
  await auth.init(); // waits for the first auth state, so a reload keeps the page
  if (to.meta.requiresAuth && !auth.user) {
    return { name: "sign-in", query: { redirect: to.fullPath } };
  }
  if (to.name === "sign-in" && auth.user) {
    return { name: "today" };
  }
  if (to.meta.requiresAuth) {
    const household = useHouseholdStore();
    await household.ensureLoaded(auth.user.uid);
    // A failed load proves nothing: App shows the error and a retry, never onboarding (R4).
    // Onboarding and the join page work without a household (invites-ui R9).
    if (
      household.state === "loaded" &&
      !household.currentId &&
      !to.meta.withoutHousehold
    ) {
      return { name: "onboarding" };
    }
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});
router.beforeEach(authGuard);

export default router;
