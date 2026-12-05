import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { wikiScrollSelector } from "@/features/wiki-pages/wiki-scroll";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    defaultOnCatch: createClientOnlyFn(async (error: unknown, info: React.ErrorInfo) => {
      if (__WEBSITE_MONITORING__) {
        const { captureRouteError } = await import("@/features/monitoring/instrument.client");
        captureRouteError(error, info);
      }
    }),
    scrollRestoration: true,
    scrollToTopSelectors: [wikiScrollSelector],
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
