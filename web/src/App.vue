<script setup>
import { RouterView } from "vue-router";
import LanguageSwitcher from "@/components/LanguageSwitcher.vue";
</script>

<template>
  <header class="app-header"><LanguageSwitcher /></header>
  <RouterView />
</template>

<style scoped>
.app-header {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 0.5rem 1rem;
}
</style>
