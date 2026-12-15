import { appManifestLocale } from "./features/install-app/manifest";
import { appManifestResponse } from "./features/install-app/manifest-response";
import { paraglideMiddleware } from "./paraglide/server.js";
import { defineCustomServerStrategy } from "./paraglide/runtime.js";
import { requestedLocale } from "./features/localization/locales";
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withPreviewHeaders } from "./features/preview/response";
import { handleMonitoring } from "./features/monitoring/tunnel";
import { monitoringPath } from "./features/monitoring/path";
import { legacyRedirect } from "./legacy-redirect";
import { env } from "cloudflare:workers";
import { prerenderFile } from "./features/site-seo/prerender";

defineCustomServerStrategy("custom-language-header", {
  getLocale: (request) => requestedLocale(request?.headers.get("Accept-Language") ?? null),
});

export default createServerEntry({
  async fetch(request, options) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname.startsWith("/_prerender/"))
      return withPreviewHeaders(request, new Response(null, { status: 404 }));
    const file = import.meta.env.PROD && prerenderFile(request.method, url);
    if (file) {
      const asset = await env.ASSETS.fetch(new Request(new URL(file, url), request));
      if (asset.status !== 404) return withPreviewHeaders(request, asset);
      await asset.body?.cancel();
    }
    const locale = appManifestLocale(pathname);
    if (locale) return withPreviewHeaders(request, appManifestResponse(request.method, locale));
    const redirect = legacyRedirect(request.method, url);
    if (redirect) return withPreviewHeaders(request, redirect);
    const response =
      pathname === monitoringPath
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
