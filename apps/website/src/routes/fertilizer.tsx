import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadFertilizerData } from "@/features/fertilizer/data";
import { fertilizerSearch } from "@/features/fertilizer/model";
import { FertilizerPage } from "@/features/fertilizer/page";
import { pageHead } from "@/features/site-seo/head";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";

export const Route = createFileRoute("/fertilizer")({
  ssr: false,
  validateSearch: fertilizerSearch,
  head: ({ match }) => pageHead(match.fullPath, m.nav_fertilizer(), m.seo_fertilizer()),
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
