import { usePageView } from "@/features/resources/page-view";
import { layouts, listNavigation } from "@/features/wiki-pages/list-page/layout";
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
  loader: () => loadNeighbors(),
  pendingComponent: NeighborsLoading,
  errorComponent: NeighborsError,
  component: NeighborsRoute,
});
function NeighborsRoute() {
  const { view, birthdays } = Route.useLoaderData();
  const data = usePageView(view);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <NeighborsPage
      data={data}
      birthdays={birthdays}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate(listNavigation(layouts.neighbors, search, update, replace))
      }
    />
  );
}
