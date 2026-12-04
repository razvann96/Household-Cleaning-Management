import { createRouter, createWebHistory } from "vue-router";

// One shared placeholder until each page has its own view (TD-web-layout-shell-1).
const placeholder = () => import("../views/PlaceholderView.vue");

// Exported so tests use the real route table.
export const routes = [
  {
    path: "/",
    name: "today",
    component: placeholder,
    meta: { titleKey: "pages.today.title" },
  },
  {
    path: "/rooms",
    name: "rooms",
    component: () => import("../views/RoomsView.vue"),
  },
  {
    path: "/rooms/:roomId",
    name: "room",
    component: () => import("../views/RoomView.vue"),
  },
  {
    path: "/history",
    name: "history",
    component: placeholder,
    meta: { titleKey: "pages.history.title" },
  },
  {
    path: "/settings",
    name: "settings",
    component: () => import("../views/SettingsView.vue"),
  },
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    component: () => import("../views/NotFoundView.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

export default router;
