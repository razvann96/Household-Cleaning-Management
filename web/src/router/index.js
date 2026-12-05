import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth.js";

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

// Only an internal path: "//host" and "/\host" are protocol-relative URLs in browsers (R7).
export function safeRedirect(value) {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\")
    ? value
    : "/";
}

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
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});
router.beforeEach(authGuard);

export default router;
