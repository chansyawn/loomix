import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadFertilizerData } from "@/features/tools/fertilizer/data";
import { fertilizerSearch } from "@/features/tools/fertilizer/model";
import { FertilizerPage } from "@/features/tools/fertilizer/page";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";

export const Route = createFileRoute("/fertilizer")({
  ssr: false,
  validateSearch: fertilizerSearch,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地配肥计算器"),
      "选择配肥原料和种植能力，预览肥料效果、产量和耗时。",
    ),
  loader: () => loadFertilizerData(),
  pendingComponent: () => <FertilizerPage />,
  errorComponent: FertilizerError,
  component: FertilizerRoute,
});

function FertilizerRoute() {
  return <FertilizerPage data={Route.useLoaderData()} search={Route.useSearch()} />;
}

function FertilizerError() {
  const router = useRouter();
  return <ListLoadError title={m.fertilizer_error()} onRetry={() => void router.invalidate()} />;
}
