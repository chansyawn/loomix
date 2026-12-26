import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { listNavigation } from "@/features/wiki-pages/list-page/layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadOmnidexPage, restoreOmnidexBrowse } from "@/features/omnidex/browse/data";
import { RewardPage } from "@/features/omnidex/rewards/page";
import { OmnidexPage } from "@/features/omnidex/browse/page";
import { omnidexSearchSchema, omnidexSearchMiddleware } from "@/features/omnidex/browse/search";
import { OmnidexLoading } from "@/features/omnidex/browse/states";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/omnidex")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: omnidexSearchSchema,
  search: { middlewares: [omnidexSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view, scope: search.scope }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadOmnidexPage> =>
    loadOmnidexPage(omnidexSearchSchema.parse(deps)),
  pendingComponent: OmnidexLoading,
  errorComponent: OmnidexError,
  component: OmnidexRoute,
});
function OmnidexRoute() {
  const { main, seasons } = Route.useLoaderData();
  const data = usePageView(main);
  const seasonData = usePageView(seasons);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  if ("collections" in data)
    return (
      <RewardPage
        data={data}
        seasons={seasonData?.seasons}
        search={search}
        onSearchChange={(update, replace) => navigate(listNavigation(search, update, replace))}
      />
    );
  return (
    <OmnidexPage
      data={restoreOmnidexBrowse(data)}
      search={search}
      onSearchChange={(update, replace) => navigate(listNavigation(search, update, replace))}
    />
  );
}
function OmnidexError() {
  return <PageLoadError title={m.omnidex_error()} />;
}
