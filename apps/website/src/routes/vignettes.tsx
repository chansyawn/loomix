import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadVignetteList } from "@/features/vignettes/data";
import { VignetteListPage } from "@/features/vignettes/list-page";
import { vignetteSearchMiddleware, vignetteSearchSchema } from "@/features/vignettes/search";
import { VignetteError, VignetteListLoading } from "@/features/vignettes/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/vignettes")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: vignetteSearchSchema,
  search: { middlewares: [vignetteSearchMiddleware] },
  loader: () => withNameSearch(loadVignetteList()),
  pendingComponent: VignetteListLoading,
  errorComponent: VignetteError,
  component: VignettesRoute,
});

function VignettesRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  return (
    <VignetteListPage
      entries={usePageView(Route.useLoaderData())}
      search={search}
      onChange={(patch, replace) =>
        void navigate({
          search: (previous) => ({ ...previous, ...patch }),
          replace,
          resetScroll: shouldResetListScroll(),
        })
      }
    />
  );
}
