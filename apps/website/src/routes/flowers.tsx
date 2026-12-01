import { createFileRoute, useRouter } from "@tanstack/react-router";
import { flowersItem } from "@/features/layout/navigation";
import { ListLoadError } from "@/features/list-page/states";
import { loadFlowersTopic } from "@/features/topics/flowers/data";
import { FlowersPage } from "@/features/topics/flowers/page";
import { flowersSearchSchema } from "@/features/topics/flowers/search";
import { site } from "@/site";

export const Route = createFileRoute("/flowers")({
  ssr: false,
  head: () => ({ meta: [{ title: `${flowersItem.title} · 专题 · ${site.name}` }] }),
  validateSearch: flowersSearchSchema,
  staleTime: Infinity,
  loader: () => loadFlowersTopic(),
  pendingComponent: () => <FlowersPage />,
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
      title={`${flowersItem.title}暂时无法加载`}
      onRetry={() => void router.invalidate()}
    />
  );
}
