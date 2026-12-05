<script setup>
import { RouterView, useRoute } from "vue-router";
import AppNavigation from "@/components/AppNavigation.vue";
import { useAuthStore } from "@/stores/auth.js";

const auth = useAuthStore();
const route = useRoute();
</script>

<template>
  <v-app>
    <!-- Hidden on the sign-in page too: no link works before the profile exists (R8). -->
    <AppNavigation v-if="auth.user && route.name !== 'sign-in'" />
    <v-main>
      <div class="pa-4">
        <RouterView />
      </div>
    </v-main>
  </v-app>
</template>
