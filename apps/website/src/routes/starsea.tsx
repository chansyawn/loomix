import { usePageView } from "@/features/resources/page-view";
import { listNavigation } from "@/features/wiki-pages/list-page/layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadStarseaList } from "@/features/starsea/data";
import { StarseaListPage } from "@/features/starsea/list-page";
import {
  resolveStarseaSearch,
  starseaMapNavigation,
  starseaSearchMiddleware,
  starseaSearchSchema,
  updateStarseaSearch,
} from "@/features/starsea/search";
import { StarseaError, StarseaListLoading } from "@/features/starsea/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/starsea")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: starseaSearchSchema,
  search: { middlewares: [starseaSearchMiddleware] },
  loader: () => loadStarseaList(),
  pendingComponent: StarseaListLoading,
  errorComponent: StarseaError,
  component: StarseaRoute,
});

function StarseaRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = resolveStarseaSearch(data.regions, Route.useSearch());
  const navigate = Route.useNavigate();
  return (
    <StarseaListPage
      data={data}
      search={search}
      onChange={(patch, replace) =>
        void navigate(
          listNavigation(
            search,
            (previous) => updateStarseaSearch(resolveStarseaSearch(data.regions, previous), patch),
            replace,
          ),
        )
      }
      onLocate={(region, islet) => void navigate(starseaMapNavigation(search, region, islet))}
    />
  );
}
