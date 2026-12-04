<script setup>
import { useI18n } from "vue-i18n";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";

const { t } = useI18n();
</script>

<template>
  <BasePage :title="t('pages.notFound.title')">
    <BaseState type="empty" :message="t('pages.notFound.message')" />
    <v-btn to="/" variant="tonal" class="mt-2">{{
      t("pages.notFound.back")
    }}</v-btn>
  </BasePage>
</template>
