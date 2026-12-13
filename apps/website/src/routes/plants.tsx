import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadPlants } from "@/features/plants/data";
import { PlantsPage } from "@/features/plants/plants-page";
import { compactPlantsSearchMiddleware, plantsSearchSchema } from "@/features/plants/search";
import { PlantsLoadError, PlantsLoading } from "@/features/plants/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/plants")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_plants(), m.seo_plants()),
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
        navigate({ search: update, replace, resetScroll: shouldResetListScroll(search.layout) })
      }
    />
  );
}

function PlantsError() {
  const router = useRouter();
  return <PlantsLoadError onRetry={() => void router.invalidate()} />;
}
