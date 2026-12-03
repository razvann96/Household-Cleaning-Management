# Vue standards

Scope: the web app in `web/`. Rule IDs (`VUE-<n>`) are cited in plans, critiques and reviews. The rules come from the TIC course: [Vue projects with Vite](https://mihai-gheorghe.gitbook.io/tic/advanced-vuejs/vite), [Vue Router](https://mihai-gheorghe.gitbook.io/tic/advanced-vuejs/vue-router), [State management with Pinia](https://mihai-gheorghe.gitbook.io/tic/advanced-vuejs/vuejs-state-management), [Composition API](https://mihai-gheorghe.gitbook.io/tic/advanced-vuejs/composition-api) and the [final assignment](https://mihai-gheorghe.gitbook.io/tic/evaluation/individual-assignment).

## VUE-1. Single-file components with `<script setup>`

Components use the Composition API in `<script setup>` and have PascalCase names. Pages live in `src/views/`, reusable components in `src/components/`. A component that grows past about 200 lines is split.

## VUE-2. Shared state lives in Pinia stores

State that several components use (the user, the current household, rooms, chores) lives in setup stores; components read it from the store and change it only through the store's actions. State that only one component uses stays in that component.

```javascript
export const useRoomsStore = defineStore("rooms", () => {
  const rooms = ref([]);
  async function load(householdId) {
    rooms.value = await api.get(`/households/${householdId}/rooms`);
  }
  return { rooms, load };
});
```

## VUE-3. One HTTP client for the API

All calls go through one module that adds the ID token (`SEC-3`), sends and reads JSON and turns an error response into one error type with `status`, `message` and `fields` (`API-4`). Components and stores never call `fetch` directly.

## VUE-4. Protected routes and one navigation guard

Routes that need a signed-in user declare `meta: { requiresAuth: true }`. One global `router.beforeEach` guard sends signed-out users to the sign-in page and back to the page they asked for after they sign in. Pages are loaded lazily: `component: () => import("../views/RoomsView.vue")`.

## VUE-5. All text goes through vue-i18n

Every text the user sees comes from the translation files, in Romanian (the default) and English, with the same keys in both languages. No text is written directly in templates or in error messages.

## VUE-6. Mobile-first and responsive

Every page works from 360px wide up to the desktop. Touch targets are at least 44px high. The layout adapts with CSS (flex, grid, breakpoints), not with separate pages for mobile.

## VUE-7. Forms validate and show the API's messages

A form checks its fields with the same rules as the API (presence, length, allowed values) before it sends them, shows each message next to its field, and also shows the field errors that the API returns (`fields` in a 400 response).

## VUE-8. No writes to Firestore and no secrets in the web app

The web app changes data only through the API (`SEC-12`). It contains only the public Firebase web configuration, from `web/.env.local`, and never the service-account key.

## VUE-9. Linting passes

The web lint command in `AGENTS.md` (ESLint with the Vue rules, and oxlint, as create-vue sets them up) reports no problems.
