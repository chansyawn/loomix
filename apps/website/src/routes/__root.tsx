import { ErrorComponent, Outlet, createRootRoute } from "@tanstack/react-router";
import { documentHead, RootDocument } from "@/app/root-document";
import { RootLayout } from "@/app/root-layout";
import { SiteNotFound } from "@/features/site-shell/site-not-found";
import { prepareRouteSearch } from "@/features/name-search/matcher";

export const Route = createRootRoute({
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
