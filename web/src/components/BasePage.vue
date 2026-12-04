<script setup>
defineProps({
  title: { type: String, required: true },
});
</script>

<template>
  <section>
    <h1 class="text-h4 mb-4">{{ title }}</h1>
    <slot />
  </section>
</template>
