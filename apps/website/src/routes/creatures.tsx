import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";

import { loadCreatures } from "@/features/creatures/data";
import { CreaturesPage } from "@/features/creatures/creatures-page";
import { creaturesSearchSchema, creaturesSearchMiddleware } from "@/features/creatures/search";
import { CreaturesLoading, CreaturesLoadError } from "@/features/creatures/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/creatures")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_creatures(), m.seo_creatures()),
  validateSearch: creaturesSearchSchema,
  search: { middlewares: [creaturesSearchMiddleware] },
  loader: () => withNameSearch(loadCreatures()),
  pendingComponent: CreaturesLoading,
  errorComponent: CreaturesLoadError,
  component: CreaturesRoute,
});

function CreaturesRoute() {
  const data = Route.useLoaderData();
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
