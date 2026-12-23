import { deLocalizeUrl, localizeUrl } from "@/paraglide/runtime.js";
import { getClient, tanstackRouterBrowserTracingIntegration } from "@sentry/tanstackstart-react";
import {
  createRoute,
  createRouter as createTanStackRouter,
  lazyRouteComponent,
} from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { z } from "zod";
import { monitoringPath } from "@/features/monitoring/path";
import { markResourcePhase } from "@/features/monitoring/trace-resource";
import { prepareRouteSearch } from "@/features/name-search/matcher";
import { hydratePageViews } from "@/features/resources/page-view";
import { pageScrollSelector } from "@/features/site-shell/page-scroll";
import { m } from "@/paraglide/messages.js";
import { routeTree } from "./routeTree.gen";

if (import.meta.env.DEV) {
  const path = "/dev/design";
  const design = createRoute({
    getParentRoute: () => routeTree,
    path,
    validateSearch: z.object({
      section: z.enum(["components", "patterns"]).optional().catch(undefined),
    }),
    staticData: { siteNavigation: { activePath: path, title: m.design_system } },
    head: () => ({ meta: [{ title: m.design_system() }, { name: "robots", content: "noindex" }] }),
    component: lazyRouteComponent(() => import("./features/dev/design/page"), "DesignPage"),
  });
  const children = Object.values(routeTree.children ?? {}).filter(
    (child) => child.options.path !== path,
  );
  routeTree.addChildren([...children, design]);
}

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    search: { strict: true },
    hydrate: async () => {
      await Promise.all([prepareRouteSearch(router.state), hydratePageViews()]);
    },
    rewrite: { input: ({ url }) => deLocalizeUrl(url), output: ({ url }) => localizeUrl(url) },
    defaultOnCatch: createClientOnlyFn(async (error: unknown, info: React.ErrorInfo) => {
      if (__WEBSITE_MONITORING__) {
        const match = router.state.matches.find((candidate) => candidate.error === error);
        if (match) markResourcePhase(error, match.preload ? "preload" : "navigation");
        const { captureRouteError } = await import("@/features/monitoring/instrument.client");
        captureRouteError(error, info);
      }
    }),
    scrollRestoration: true,
    scrollToTopSelectors: [pageScrollSelector],
    defaultPreload: "intent",
    defaultStaleTime: Infinity,
    defaultPreloadStaleTime: Infinity,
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
