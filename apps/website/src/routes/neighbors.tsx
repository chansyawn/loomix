import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadNeighbors } from "@/features/neighbors/data";
import { NeighborsPage } from "@/features/neighbors/list-page";
import { neighborsSearchMiddleware, neighborsSearchSchema } from "@/features/neighbors/search";
import { NeighborsLoading, NeighborsError } from "@/features/neighbors/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/neighbors")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: neighborsSearchSchema,
  search: { middlewares: [neighborsSearchMiddleware] },
  loader: () => withNameSearch(loadNeighbors()),
  pendingComponent: NeighborsLoading,
  errorComponent: NeighborsError,
  component: NeighborsRoute,
});
function NeighborsRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <NeighborsPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
