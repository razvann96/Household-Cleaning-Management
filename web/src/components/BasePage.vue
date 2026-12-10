<script setup>
defineProps({
  title: { type: String, required: true },
  icon: { type: String, default: "" }, // an SVG path, drawn before the title
});
</script>

<template>
  <section>
    <h1 class="text-h4 mb-4 d-flex align-center ga-3">
      <v-icon v-if="icon" :icon="icon" size="32" />
      {{ title }}
    </h1>
    <slot />
  </section>
</template>
