import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { loadFlowerBreeding } from "@/features/flowers/data";
import { FlowersPage } from "@/features/flowers/page";
import { ToolPage } from "@/features/wiki-pages/tool-page";
import { Skeleton } from "@/ui/components/skeleton";
import { flowersSearchSchema } from "@/features/flowers/search";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/flowers")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_flowers(), m.seo_flowers()),
  validateSearch: flowersSearchSchema,
  staleTime: Infinity,
  loader: () => loadFlowerBreeding(),
  pendingComponent: () => (
    <ToolPage title={m.nav_flowers()} loading>
      <span role="status" className="sr-only">
        {m.breeding_loading()}
      </span>
      <Skeleton aria-hidden="true" className="h-72 w-full" />
    </ToolPage>
  ),
  errorComponent: FlowersError,
  component: FlowersRoute,
});

function FlowersRoute() {
  const series = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FlowersPage
      series={series}
      selectedId={search.series}
      onSelect={(id) =>
        void navigate({ search: { series: id }, replace: true, resetScroll: false })
      }
    />
  );
}

function FlowersError() {
  const router = useRouter();
  return (
    <ListLoadError
      title={m.flower_list_error({ name: m.nav_flowers() })}
      onRetry={() => void router.invalidate()}
    />
  );
}
