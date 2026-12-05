import { captureException, init } from "@sentry/tanstackstart-react";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { monitoringPath } from "./path";

if (__WEBSITE_MONITORING__ && location.origin === __WEBSITE_MONITORING__.origin) {
  init({
    dsn: __WEBSITE_MONITORING__.dsn,
    tunnel: monitoringPath,
    environment: __WEBSITE_MONITORING__.environment,
    release: __WEBSITE_MONITORING__.release,
    initialScope: {
      tags: {
        resource_release: __WEBSITE_MONITORING__.resourceRelease,
        pr_number: __WEBSITE_MONITORING__.prNumber,
      },
    },
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    integrations: (defaults) =>
      defaults.filter(({ name }) => !["BrowserSession", "Breadcrumbs"].includes(name)),
    sendClientReports: false,
    beforeSend(event, hint) {
      const error = hint.originalException;
      if (
        isNotFound(error) ||
        isRedirect(error) ||
        (error instanceof Error && error.name === "AbortError")
      )
        return null;
      if (event.request?.url) event.request.url = event.request.url.split(/[?#]/, 1)[0];
      return event;
    },
  });
}

export function captureRouteError(error: unknown, info: { componentStack?: string | null }) {
  captureException(error, { contexts: { react: { componentStack: info.componentStack } } });
}
