import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ListLoadError } from "@/features/list-page/states";
import { loadFlowersTopic } from "@/features/topics/flowers/data";
import { FlowersPage } from "@/features/topics/flowers/page";
import { flowersSearchSchema } from "@/features/topics/flowers/search";

export const Route = createFileRoute("/flowers")({
  ssr: false,
  head: () => ({ meta: [{ title: "花卉 · 专题 · 络米星集" }] }),
  validateSearch: flowersSearchSchema,
  staleTime: Infinity,
  loader: () => loadFlowersTopic(),
  pendingComponent: () => (
    <p role="status" className="py-8 text-muted-foreground">
      正在加载花卉杂交配方…
    </p>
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
  return <ListLoadError title="花卉专题暂时无法加载" onRetry={() => void router.invalidate()} />;
}
