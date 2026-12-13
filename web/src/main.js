import { createApp } from "vue";
import { createPinia } from "pinia";

import App from "./App.vue";
import { createAppI18n } from "./i18n";
import { createAppVuetify } from "./plugins/vuetify";
import "./styles/utilities.css";
import router from "./router";

// One i18n instance for the app's texts and Vuetify's (R9).
const i18n = createAppI18n();

createApp(App)
  .use(createPinia())
  .use(i18n)
  .use(router)
  .use(createAppVuetify(i18n))
  .mount("#app");
