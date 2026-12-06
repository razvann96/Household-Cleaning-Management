import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

// One shared placeholder until each page has its own view (TD-web-layout-shell-1).
const placeholder = () => import("../views/PlaceholderView.vue");

// Exported so tests use the real route table.
export const routes = [
  {
    path: "/",
    name: "today",
    component: placeholder,
    meta: { titleKey: "pages.today.title", requiresAuth: true },
  },
  {
    path: "/rooms",
    name: "rooms",
    component: () => import("../views/RoomsView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/rooms/:roomId",
    name: "room",
    component: () => import("../views/RoomView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/history",
    name: "history",
    component: placeholder,
    meta: { titleKey: "pages.history.title", requiresAuth: true },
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
    meta: { requiresAuth: true },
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
    if (
      household.state === "loaded" &&
      !household.currentId &&
      to.name !== "onboarding"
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
