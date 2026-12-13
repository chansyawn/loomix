import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadOmnidexBrowse } from "@/features/omnidex/browse/data";
import { OmnidexPage } from "@/features/omnidex/browse/page";
import {
  omnidexSearchSchema,
  compactOmnidexSearchMiddleware,
} from "@/features/omnidex/browse/search";
import { OmnidexLoading } from "@/features/omnidex/browse/states";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/omnidex")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_omnidex(), m.seo_omnidex()),
  validateSearch: omnidexSearchSchema,
  search: { middlewares: [compactOmnidexSearchMiddleware] },
  loader: () => loadOmnidexBrowse(),
  pendingComponent: OmnidexLoading,
  errorComponent: OmnidexError,
  component: OmnidexRoute,
});
function OmnidexRoute() {
  const data = Route.useLoaderData(),
    search = Route.useSearch(),
    navigate = Route.useNavigate();
  return (
    <OmnidexPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll(search.layout) })
      }
    />
  );
}
function OmnidexError() {
  const router = useRouter();
  return <ListLoadError title={m.omnidex_error()} onRetry={() => void router.invalidate()} />;
}
