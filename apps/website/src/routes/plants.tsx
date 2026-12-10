import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadPlants } from "@/features/omnidex/plants/data";
import { PlantsPage } from "@/features/omnidex/plants/plants-page";
import {
  compactPlantsSearchMiddleware,
  plantsSearchSchema,
} from "@/features/omnidex/plants/search";
import { PlantsLoadError, PlantsLoading } from "@/features/omnidex/plants/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/plants")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地植物图鉴"),
      "查找《星布谷地》的作物和花卉，浏览植物系列，查看种植、收获及花卉杂交相关资料。",
    ),
  validateSearch: plantsSearchSchema,
  search: { middlewares: [compactPlantsSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadPlants> =>
    loadPlants(plantsSearchSchema.parse(deps).view),
  pendingComponent: PlantsLoading,
  errorComponent: PlantsError,
  component: PlantsRoute,
});

function PlantsRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <PlantsPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function PlantsError() {
  const router = useRouter();
  return <PlantsLoadError onRetry={() => void router.invalidate()} />;
}
