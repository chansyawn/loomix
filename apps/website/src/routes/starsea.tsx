import { usePageView } from "@/features/resources/page-view";
import { starseaLayout } from "@/features/starsea/preferences";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadStarseaList } from "@/features/starsea/data";
import { StarseaListPage } from "@/features/starsea/list-page";
import {
  resolveStarseaSearch,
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
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <StarseaListPage
      data={data}
      search={resolveStarseaSearch(data.regions, search)}
      onChange={(patch, replace) =>
        void navigate({
          search: (previous) =>
            updateStarseaSearch(resolveStarseaSearch(data.regions, previous), patch),
          replace,
          resetScroll:
            !patch.islet && shouldResetListScroll(starseaLayout, patch.layout ?? search.layout),
        })
      }
    />
  );
}
