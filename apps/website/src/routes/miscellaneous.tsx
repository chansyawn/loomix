import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";
import { loadMiscellaneous } from "@/features/miscellaneous/data";
import { MiscellaneousPage } from "@/features/miscellaneous/page";
import {
  miscellaneousSearchMiddleware,
  miscellaneousSearchSchema,
} from "@/features/miscellaneous/search";
import { MiscellaneousLoadError, MiscellaneousLoading } from "@/features/miscellaneous/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/miscellaneous")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: miscellaneousSearchSchema,
  search: { middlewares: [miscellaneousSearchMiddleware] },
  loader: () => withNameSearch(loadMiscellaneous()),
  pendingComponent: MiscellaneousLoading,
  errorComponent: MiscellaneousLoadError,
  component: MiscellaneousRoute,
});

function MiscellaneousRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <MiscellaneousPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
