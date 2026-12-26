import { usePageView } from "@/features/resources/page-view";
import { listNavigation } from "@/features/wiki-pages/list-page/layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadStarseaList } from "@/features/starsea/data";
import { useEndedSeasons } from "@/features/seasons/calendar";
import { filterIslets, resolveMapPosition } from "@/features/starsea/query";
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
  loader: async () => ({ view: await loadStarseaList(), now: Date.now() }),
  pendingComponent: StarseaListLoading,
  errorComponent: StarseaError,
  component: StarseaRoute,
});

function StarseaRoute() {
  const { view, now } = Route.useLoaderData();
  const data = usePageView(view);
  const ended = useEndedSeasons(now);
  const input = resolveStarseaSearch(data, Route.useSearch());
  const result = filterIslets(data.islets, input, data.regions, ended);
  const search = resolveMapPosition(result.rows, input);
  const navigate = Route.useNavigate();
  return (
    <StarseaListPage
      data={data}
      result={result}
      search={search}
      onChange={(patch, replace) =>
        void navigate(listNavigation(search, updateStarseaSearch(search, patch), replace))
      }
      onLocate={(region, islet) => void navigate(starseaMapNavigation(search, region, islet))}
    />
  );
}
