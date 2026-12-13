import { createFileRoute } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { withNameSearch } from "@/features/name-search/matcher";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { loadConstruction } from "@/features/construction/data";
import { ConstructionLoading, ConstructionPage } from "@/features/construction/page";
import { constructionSearch, constructionMiddleware } from "@/features/construction/search";

export const Route = createFileRoute("/construction")({
  ssr: false,
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: constructionSearch,
  search: { middlewares: [constructionMiddleware] },
  loader: () => withNameSearch(loadConstruction()),
  pendingComponent: ConstructionLoading,
  errorComponent: () => (
    <PageLoadError title={m.list_load_error({ title: m.nav_construction() })} />
  ),
  component: ConstructionRoute,
});

function ConstructionRoute() {
  const navigate = Route.useNavigate();
  return (
    <ConstructionPage
      data={Route.useLoaderData()}
      search={Route.useSearch()}
      onSearchChange={(search, replace = false) =>
        navigate({ search, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
