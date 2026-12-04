<script setup>
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";

const route = useRoute();
const { t } = useI18n();

// TODO(TD-web-layout-shell-1): Today, Rooms and History share this placeholder until their real pages replace it.
</script>

<template>
  <BasePage :title="t(route.meta.titleKey)">
    <BaseState type="empty" :message="t('pages.comingSoon')" />
  </BasePage>
</template>
