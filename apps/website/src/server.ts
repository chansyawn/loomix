import { paraglideMiddleware } from "./paraglide/server.js";
import { defineCustomServerStrategy } from "./paraglide/runtime.js";
import { requestedLocale } from "./features/localization/locales";
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withPreviewHeaders } from "./features/preview/response";
import { handleMonitoring } from "./features/monitoring/tunnel";
import { monitoringPath } from "./features/monitoring/path";

defineCustomServerStrategy("custom-language-header", {
  getLocale: (request) => requestedLocale(request?.headers.get("Accept-Language") ?? null),
});

export default createServerEntry({
  async fetch(request, options) {
    const response =
      new URL(request.url).pathname === monitoringPath
        ? await handleMonitoring(request, __WEBSITE_MONITORING__)
        : await paraglideMiddleware(request, () => handler.fetch(request, options), {
            redirect: "navigation",
            onRedirect: (response) => {
              response.headers.set("Cache-Control", "private, no-store");
              response.headers.append("Vary", "Accept-Language");
            },
          });
    return withPreviewHeaders(request, response);
  },
});
