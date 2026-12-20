import type { Router } from "vue-router";

import store from "@/store";
import ROUTES from "@/constants/routes";

type ErrorHandler = (error: any, router: Router) => void;

export function getErrorMessage(error: any): string {
  return error?.response?.data?.message ?? error?.message ?? "Something went wrong";
}

function redirectToConnect(error: any, router: Router) {
  const currentRoute = router.currentRoute.value;

  if (currentRoute.name === "connect") {
    return;
  }

  store.ui.setters.setConnectionError(getErrorMessage(error));

  router.replace({
    name: "connect",
    query: { redirect: currentRoute.fullPath },
  });
}

const errorHandlers: Record<string, Record<string, ErrorHandler>> = {
  GET: {
    [ROUTES.TABLE.ALL]: redirectToConnect,
  },
};

export function handleResponseError(error: any, router: Router) {
  const config = error?.config;

  const method: string | undefined = config?.method?.toUpperCase();
  const url: string | undefined = config?.url?.split("?")[0];

  if (!method || !url) {
    return;
  }

  const handler = errorHandlers[method]?.[url];

  if (!handler) {
    return;
  }

  handler(error, router);
}
