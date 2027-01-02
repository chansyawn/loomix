import { createFileRoute } from "@tanstack/react-router";
import { loadPageView, usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { seasonsSearch, seasonsMiddleware } from "@/features/seasons/search";
import type { SeasonsData } from "@/features/seasons/data";
import { SeasonsLoading } from "@/features/seasons/loading";
import { SeasonsPage } from "@/features/seasons/page";

export const Route = createFileRoute("/seasons")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: seasonsSearch,
  search: { middlewares: [seasonsMiddleware] },
  loader: async () => ({
    view: await loadPageView<SeasonsData>("seasons/index"),
    now: Date.now(),
  }),
  pendingComponent: SeasonsLoading,
  errorComponent: () => <PageLoadError title={m.list_load_error({ title: m.nav_seasons() })} />,
  component: SeasonsRoute,
});

function SeasonsRoute() {
  const { view, now } = Route.useLoaderData();
  const data = usePageView(view);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SeasonsPage
      data={data}
      initialTime={now}
      search={search}
      onChange={(next) => void navigate({ search: next, hash: "", resetScroll: false })}
    />
  );
}
