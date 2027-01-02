import { createFileRoute } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { usePageView } from "@/features/resources/page-view";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { listNavigation } from "@/features/wiki-pages/list-page/layout";
import { loadConstructionPage } from "@/features/construction/data";
import { ConstructionLoading } from "@/features/construction/layout";
import { ConstructionPage } from "@/features/construction/page";
import { constructionSearch, constructionMiddleware } from "@/features/construction/search";

export const Route = createFileRoute("/construction")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: constructionSearch,
  search: { middlewares: [constructionMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadConstructionPage> =>
    loadConstructionPage(constructionSearch.parse(deps).view),
  pendingComponent: ConstructionLoading,
  errorComponent: () => (
    <PageLoadError title={m.list_load_error({ title: m.nav_construction() })} />
  ),
  component: ConstructionRoute,
});

function ConstructionRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const { main, neighbors } = Route.useLoaderData();
  return (
    <ConstructionPage
      data={usePageView(main)}
      neighbors={neighbors}
      search={search}
      onSearchChange={(update, replace) => navigate(listNavigation(search, update, replace))}
    />
  );
}
