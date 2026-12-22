import axios from "axios";
import { createApp } from "vue";

import { initDarkReader } from "@/utils/theme";
import { handleResponseError } from "@/utils/connection";
import { DEFAULT_CONNECTION_ID, addConnectionHeader, isUnknownConnection, selectConnection } from "@/utils/connections";

import store from "@/store";

import App from "@/App.vue";
import router from "@/router";

import "bootstrap";
import "@/assets/main.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "../node_modules/bootstrap/scss/bootstrap.scss";

axios.interceptors.request.use((config) => {
  store.ui.setters.setIsLoading(true);
  return addConnectionHeader(config);
});

axios.interceptors.response.use(
  (response) => {
    store.ui.setters.setIsLoading(false);
    return response;
  },
  (error) => {
    store.ui.setters.setIsLoading(false);

    if (isUnknownConnection(error)) {
      selectConnection(DEFAULT_CONNECTION_ID);
      window.location.assign(router.resolve({ name: "home" }).href);

      return Promise.reject(error);
    }

    handleResponseError(error, router);
    return Promise.reject(error);
  },
);

axios.defaults.baseURL = import.meta.env.VITE_API_BASE_URL;

initDarkReader();

const app = createApp(App);
app.use(router);
app.mount("#app");
