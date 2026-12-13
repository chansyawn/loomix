import { deLocalizeUrl, localizeUrl } from "@/paraglide/runtime.js";
import { getClient, tanstackRouterBrowserTracingIntegration } from "@sentry/tanstackstart-react";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { monitoringPath } from "@/features/monitoring/path";
import { tableScrollSelector, wikiScrollSelector } from "@/features/wiki-pages/wiki-scroll";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    rewrite: { input: ({ url }) => deLocalizeUrl(url), output: ({ url }) => localizeUrl(url) },
    defaultOnCatch: createClientOnlyFn(async (error: unknown, info: React.ErrorInfo) => {
      if (__WEBSITE_MONITORING__) {
        const { captureRouteError } = await import("@/features/monitoring/instrument.client");
        captureRouteError(error, info);
      }
    }),
    scrollRestoration: true,
    scrollToTopSelectors: [wikiScrollSelector, tableScrollSelector],
    defaultPreload: "intent",
  });

  if (!router.isServer) {
    createClientOnlyFn(() => {
      getClient()?.addIntegration(
        tanstackRouterBrowserTracingIntegration(router, {
          ignoreResourceSpans: ["resource.img"],
          shouldCreateSpanForRequest: (url) =>
            url !== monitoringPath && url !== `${location.origin}${monitoringPath}`,
        }),
      );
    })();
  }
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
