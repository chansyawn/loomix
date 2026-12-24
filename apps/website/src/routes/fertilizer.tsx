import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { createFileRoute } from "@tanstack/react-router";
import { loadFertilizerData } from "@/features/fertilizer/data";
import { fertilizerSearchMiddleware, fertilizerSearchSchema } from "@/features/fertilizer/search";
import { toolNavigation } from "@/features/wiki-pages/tool-navigation";
import { FertilizerPage } from "@/features/fertilizer/page";
import { FertilizerLoading } from "@/features/fertilizer/layout";
import { staticPageHead } from "@/features/site-seo/head";
import { PageLoadError } from "@/features/wiki-pages/page-states";

export const Route = createFileRoute("/fertilizer")({
  validateSearch: fertilizerSearchSchema,
  search: { middlewares: [fertilizerSearchMiddleware] },
  head: ({ match }) => staticPageHead(match.fullPath),
  loader: () => loadFertilizerData(),
  pendingComponent: FertilizerLoading,
  errorComponent: FertilizerError,
  component: FertilizerRoute,
});

function FertilizerRoute() {
  const navigate = Route.useNavigate();
  return (
    <FertilizerPage
      data={usePageView(Route.useLoaderData())}
      search={Route.useSearch()}
      onChange={(search) => void navigate(toolNavigation(search))}
    />
  );
}

function FertilizerError() {
  return <PageLoadError title={m.fertilizer_error()} />;
}
