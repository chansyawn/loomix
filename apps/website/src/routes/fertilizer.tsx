import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { loadFertilizerData } from "@/features/fertilizer/data";
import { fertilizerSearch } from "@/features/fertilizer/model";
import { FertilizerPage } from "@/features/fertilizer/page";
import { FertilizerLoading } from "@/features/fertilizer/layout";
import { pageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";

export const Route = createFileRoute("/fertilizer")({
  ssr: false,
  validateSearch: fertilizerSearch,
  head: ({ match }) => pageHead(match.fullPath, m.nav_fertilizer(), m.seo_fertilizer()),
  loader: () => withNameSearch(loadFertilizerData()),
  pendingComponent: FertilizerLoading,
  errorComponent: FertilizerError,
  component: FertilizerRoute,
});

function FertilizerRoute() {
  return <FertilizerPage data={Route.useLoaderData()} search={Route.useSearch()} />;
}

function FertilizerError() {
  return <PageLoadError title={m.fertilizer_error()} />;
}
