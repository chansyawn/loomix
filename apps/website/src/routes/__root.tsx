import { ErrorComponent, Outlet, createRootRoute } from "@tanstack/react-router";
import { documentHead, RootDocument } from "@/app/root-document";
import { RootLayout } from "@/app/root-layout";
import { SiteNotFound } from "@/features/site-shell/site-not-found";

export const Route = createRootRoute({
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
