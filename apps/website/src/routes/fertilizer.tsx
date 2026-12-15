import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { loadFertilizerData } from "@/features/fertilizer/data";
import { fertilizerSearch } from "@/features/fertilizer/model";
import { FertilizerPage } from "@/features/fertilizer/page";
import { FertilizerLoading } from "@/features/fertilizer/layout";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";

export const Route = createFileRoute("/fertilizer")({
  validateSearch: fertilizerSearch,
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () => withNameSearch(loadFertilizerData()),
  pendingComponent: FertilizerLoading,
  errorComponent: FertilizerError,
  component: FertilizerRoute,
});

function FertilizerRoute() {
  return <FertilizerPage data={usePageView(Route.useLoaderData())} search={Route.useSearch()} />;
}

function FertilizerError() {
  return <PageLoadError title={m.fertilizer_error()} />;
}
