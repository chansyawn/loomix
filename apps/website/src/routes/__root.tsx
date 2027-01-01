import {
  ErrorComponent,
  Outlet,
  createRootRoute,
  retainSearchParams,
} from "@tanstack/react-router";
import { documentHead, RootDocument } from "@/app/root-document";
import { RootLayout } from "@/app/root-layout";
import { marketDebug, type MarketDebugMode } from "@/features/dev/market";
import { SiteNotFound } from "@/features/site-shell/site-not-found";
import { prepareRouteSearch } from "@/features/name-search/matcher";

type DebugSearch = { marketDebug?: MarketDebugMode };

export const Route = createRootRoute({
  ...(import.meta.env.DEV && {
    validateSearch: (search: Record<string, unknown>): DebugSearch => {
      const mode = marketDebug(search.marketDebug);
      return mode ? { marketDebug: mode } : {};
    },
    search: { middlewares: [retainSearchParams<DebugSearch>(["marketDebug"])] },
  }),
  beforeLoad: prepareRouteSearch,
  head: ({ matches }) =>
    documentHead(matches.some((match) => match.status === "notFound" || match._notFound)),
  errorComponent: ErrorComponent,
  shellComponent: RootDocument,
  component: () => (
    <RootLayout>
      <Outlet />
    </RootLayout>
  ),
  notFoundComponent: SiteNotFound,
});
