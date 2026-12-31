import { marketGateway } from "./features/market/gateway";
import { appManifestLocale } from "./features/install-app/manifest";
import { appManifestResponse } from "./features/install-app/manifest-response";
import { paraglideMiddleware } from "@/paraglide/server.js";
import { defineCustomServerStrategy } from "@/paraglide/runtime.js";
import { requestedLocale } from "./features/localization/locales";
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";
import { withSiteHeaders } from "./response";
import { datasetResponse } from "./features/resources/datasets";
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
    if (pathname.startsWith("/api/market/"))
      return withSiteHeaders(
        request,
        await marketGateway(request, env, __MARKET_LOCAL__, caches.default),
      );
    if (pathname.startsWith("/datasets/"))
      return withSiteHeaders(
        request,
        datasetResponse(pathname, request.method, import.meta.env.VITE_RESOURCE_BASE_URL),
      );
    if (pathname.startsWith("/_prerender/"))
      return withSiteHeaders(request, new Response(null, { status: 404 }));
    const file = import.meta.env.PROD && prerenderFile(request.method, url);
    if (file) {
      const asset = await env.ASSETS.fetch(new Request(new URL(file, url), request));
      if (asset.status !== 404) return withSiteHeaders(request, asset);
      await asset.body?.cancel();
    }
    const locale = appManifestLocale(pathname);
    if (locale) return withSiteHeaders(request, appManifestResponse(request.method, locale));
    const redirect = legacyRedirect(request.method, url);
    if (redirect) return withSiteHeaders(request, redirect);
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
    return withSiteHeaders(request, response);
  },
});
