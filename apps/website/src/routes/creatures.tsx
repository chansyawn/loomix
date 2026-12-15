import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";

import { loadCreatures } from "@/features/creatures/data";
import { CreaturesPage } from "@/features/creatures/page";
import { creaturesSearchSchema, creaturesSearchMiddleware } from "@/features/creatures/search";
import { CreaturesLoading, CreaturesLoadError } from "@/features/creatures/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/creatures")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: creaturesSearchSchema,
  search: { middlewares: [creaturesSearchMiddleware] },
  loader: () => withNameSearch(loadCreatures()),
  pendingComponent: CreaturesLoading,
  errorComponent: CreaturesLoadError,
  component: CreaturesRoute,
});

function CreaturesRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <CreaturesPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
