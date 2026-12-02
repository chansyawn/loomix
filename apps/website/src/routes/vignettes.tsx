import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { loadVignetteList } from "@/features/vignettes/data";
import { VignetteListPage } from "@/features/vignettes/list-page";
import { vignetteSearchMiddleware, vignetteSearchSchema } from "@/features/vignettes/search";
import { VignetteError, VignetteListLoading } from "@/features/vignettes/states";
import { formatPageTitle, pageHead } from "@/infrastructure/seo/head";

export const Route = createFileRoute("/vignettes")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地小栖地图鉴"),
      "按场地筛选《星布谷地》的小栖地，在布景详情中查看摆放要求、参考摆法及关联的生物和友邻。",
    ),
  validateSearch: vignetteSearchSchema,
  search: { middlewares: [vignetteSearchMiddleware] },
  loader: () => loadVignetteList(),
  pendingComponent: VignetteListLoading,
  errorComponent: VignetteError,
  component: VignettesRoute,
});

function VignettesRoute() {
  const navigate = Route.useNavigate();
  const historyIndex = useRouterState({ select: (state) => state.location.state.__TSR_index });
  return (
    <VignetteListPage
      entries={Route.useLoaderData()}
      search={Route.useSearch()}
      historyIndex={historyIndex}
      onChange={(patch, replace) =>
        void navigate({
          search: (previous) => ({ ...previous, ...patch }),
          replace,
          resetScroll: false,
        })
      }
    />
  );
}
