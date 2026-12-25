import { createFileRoute } from "@tanstack/react-router";
import { loadPageView, usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { seasonsSearch, seasonsMiddleware } from "@/features/seasons/search";
import type { SeasonsData } from "@/features/seasons/data";
import { SeasonsPage, SeasonsLoading } from "@/features/seasons/page";

export const Route = createFileRoute("/seasons")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: seasonsSearch,
  search: { middlewares: [seasonsMiddleware] },
  loader: () => loadPageView<SeasonsData>("seasons/index"),
  pendingComponent: SeasonsLoading,
  errorComponent: () => <PageLoadError title={m.list_load_error({ title: m.nav_seasons() })} />,
  component: SeasonsRoute,
});

function SeasonsRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SeasonsPage
      data={data}
      search={search}
      onChange={(next) => void navigate({ search: next, resetScroll: false })}
    />
  );
}
