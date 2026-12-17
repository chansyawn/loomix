import { createFileRoute } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { usePageView } from "@/features/resources/page-view";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/layout";
import { loadConstruction } from "@/features/construction/data";
import { ConstructionLoading, ConstructionPage } from "@/features/construction/page";
import { constructionSearch, constructionMiddleware } from "@/features/construction/search";

export const Route = createFileRoute("/construction")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: constructionSearch,
  search: { middlewares: [constructionMiddleware] },
  loader: () => loadConstruction(),
  pendingComponent: ConstructionLoading,
  errorComponent: () => (
    <PageLoadError title={m.list_load_error({ title: m.nav_construction() })} />
  ),
  component: ConstructionRoute,
});

function ConstructionRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  return (
    <ConstructionPage
      data={usePageView(Route.useLoaderData())}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({
          search: update,
          replace,
          resetScroll: shouldResetListScroll("omnidex", search.layout),
        })
      }
    />
  );
}
