<script setup>
import { RouterView } from "vue-router";
import AppNavigation from "@/components/AppNavigation.vue";
</script>

<template>
  <v-app>
    <AppNavigation />
    <v-main>
      <div class="pa-4">
        <RouterView />
      </div>
    </v-main>
  </v-app>
</template>
