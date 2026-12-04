import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import { createAppI18n } from "./i18n";
import { createAppVuetify } from "./plugins/vuetify";
import router from "./router";

createApp(App)
  .use(createPinia())
  .use(createAppI18n())
  .use(router)
  .use(createAppVuetify())
  .mount("#app");
