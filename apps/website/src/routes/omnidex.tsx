import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadOmnidexBrowse, restoreOmnidexBrowse } from "@/features/omnidex/browse/data";
import { OmnidexPage } from "@/features/omnidex/browse/page";
import { omnidexSearchSchema, omnidexSearchMiddleware } from "@/features/omnidex/browse/search";
import { OmnidexLoading } from "@/features/omnidex/browse/states";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/omnidex")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: omnidexSearchSchema,
  search: { middlewares: [omnidexSearchMiddleware] },
  loader: () => withNameSearch(loadOmnidexBrowse()),
  pendingComponent: OmnidexLoading,
  errorComponent: OmnidexError,
  component: OmnidexRoute,
});
function OmnidexRoute() {
  const data = restoreOmnidexBrowse(usePageView(Route.useLoaderData())),
    search = Route.useSearch(),
    navigate = Route.useNavigate();
  return (
    <OmnidexPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
function OmnidexError() {
  return <PageLoadError title={m.omnidex_error()} />;
}
