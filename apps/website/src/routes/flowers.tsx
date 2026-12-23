import { m } from "@/paraglide/messages.js";
import { usePageView } from "@/features/resources/page-view";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { loadFlowerBreeding } from "@/features/flowers/data";
import { FlowersPage } from "@/features/flowers/page";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { toolNavigation } from "@/features/wiki-pages/tool-navigation";
import { Skeleton } from "@/ui/components/skeleton";
import { flowersSearchSchema } from "@/features/flowers/search";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/flowers")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: flowersSearchSchema,
  loader: () => loadFlowerBreeding(),
  pendingComponent: () => (
    <PageFrame title={m.nav_flowers()} loading>
      <span role="status" className="sr-only">
        {m.breeding_loading()}
      </span>
      <div
        aria-hidden="true"
        className="grid gap-4 @3xl/page:grid-cols-[17rem_minmax(0,1fr)] @3xl/page:gap-6"
      >
        <Skeleton className="h-56 @3xl/page:h-96" />
        <div className="grid content-start gap-4">
          <Skeleton className="h-8 w-full max-w-lg" />
          <Skeleton className="h-72" />
        </div>
      </div>
    </PageFrame>
  ),
  errorComponent: FlowersError,
  component: FlowersRoute,
});

function FlowersRoute() {
  const series = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FlowersPage
      series={series}
      selectedId={search.series}
      targetId={search.target}
      onSelect={(id, target) => void navigate(toolNavigation({ series: id, target }))}
    />
  );
}

function FlowersError() {
  return <PageLoadError title={m.flower_list_error({ name: m.nav_flowers() })} />;
}
