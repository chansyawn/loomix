import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { flowersItem } from "@/features/tools/navigation";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { loadFlowerHybridization } from "@/features/tools/flowers/data";
import { FlowersPage } from "@/features/tools/flowers/page";
import { flowersSearchSchema } from "@/features/tools/flowers/search";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/flowers")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle(`星布谷地${flowersItem.title}图谱`),
      "按花卉品种查看《星布谷地》的杂交派生图，查找不同花色的亲本组合，并打开花朵的图鉴资料。",
    ),
  validateSearch: flowersSearchSchema,
  staleTime: Infinity,
  loader: () => loadFlowerHybridization(),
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
      title={m.flower_list_error({ name: m.nav_flowers() })}
      onRetry={() => void router.invalidate()}
    />
  );
}
