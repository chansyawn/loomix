import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { loadStarseaList } from "@/features/starsea/data";
import { StarseaListPage } from "@/features/starsea/list-page";
import {
  resolveStarseaSearch,
  starseaSearchMiddleware,
  starseaSearchSchema,
} from "@/features/starsea/search";
import { StarseaError, StarseaListLoading } from "@/features/starsea/states";
import { formatPageTitle, pageHead } from "@/infrastructure/seo/head";

export const Route = createFileRoute("/starsea")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地星海与星屿资料"),
      "按星海区域查找《星布谷地》的星屿，打开星屿资料查看生物、特产和友邻邂逅提示。",
    ),
  validateSearch: starseaSearchSchema,
  search: { middlewares: [starseaSearchMiddleware] },
  loader: () => loadStarseaList(),
  pendingComponent: StarseaListLoading,
  errorComponent: StarseaError,
  component: StarseaRoute,
});

function StarseaRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const historyIndex = useRouterState({ select: (state) => state.location.state.__TSR_index });
  return (
    <StarseaListPage
      data={data}
      search={resolveStarseaSearch(data.regions, search)}
      historyIndex={historyIndex}
      onChange={(patch, replace) =>
        void navigate({
          search: (previous) => ({ ...resolveStarseaSearch(data.regions, previous), ...patch }),
          replace,
          resetScroll: false,
        })
      }
    />
  );
}
