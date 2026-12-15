import { withNameSearch } from "@/features/name-search/matcher";
import { usePageView } from "@/features/resources/page-view";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute } from "@tanstack/react-router";

import { loadClothing } from "@/features/clothing/data";
import { ClothingPage } from "@/features/clothing/page";
import { clothingSearchSchema, clothingSearchMiddleware } from "@/features/clothing/search";
import { ClothingLoading, ClothingLoadError } from "@/features/clothing/states";
import { staticPageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/clothing")({
  head: ({ match }) => staticPageHead(match.fullPath),
  validateSearch: clothingSearchSchema,
  search: { middlewares: [clothingSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadClothing> =>
    withNameSearch(loadClothing(clothingSearchSchema.parse(deps).view)),
  pendingComponent: ClothingLoading,
  errorComponent: ClothingLoadError,
  component: ClothingRoute,
});

function ClothingRoute() {
  const data = usePageView(Route.useLoaderData());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <ClothingPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll() })
      }
    />
  );
}
