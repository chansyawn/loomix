import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadFertilizerBlendTopic } from "@/features/topics/fertilizer-blend/data";
import { fertilizerBlendSearch } from "@/features/topics/fertilizer-blend/model";
import { FertilizerBlendPage } from "@/features/topics/fertilizer-blend/page";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";

export const Route = createFileRoute("/fertilizer-blend")({
  ssr: false,
  validateSearch: fertilizerBlendSearch,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地配肥计算器"),
      "选择配肥原料和种植能力，预览肥料效果、产量和耗时。",
    ),
  loader: () => loadFertilizerBlendTopic(),
  pendingComponent: () => <FertilizerBlendPage />,
  errorComponent: FertilizerBlendError,
  component: FertilizerBlendRoute,
});

function FertilizerBlendRoute() {
  return <FertilizerBlendPage data={Route.useLoaderData()} search={Route.useSearch()} />;
}

function FertilizerBlendError() {
  const router = useRouter();
  return <ListLoadError title="配肥资料暂时无法加载" onRetry={() => void router.invalidate()} />;
}
