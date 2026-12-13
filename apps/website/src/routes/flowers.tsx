import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { loadFlowerBreeding } from "@/features/flowers/data";
import { FlowersPage } from "@/features/flowers/page";
import { PageFrame } from "@/features/wiki-pages/page-frame";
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
    <PageFrame title={m.nav_flowers()} loading>
      <span role="status" className="sr-only">
        {m.breeding_loading()}
      </span>
      <div aria-hidden="true" className="grid gap-4">
        <Skeleton className="h-8 w-full max-w-lg" />
        <Skeleton className="h-72" />
      </div>
    </PageFrame>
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
  return <PageLoadError title={m.flower_list_error({ name: m.nav_flowers() })} />;
}
