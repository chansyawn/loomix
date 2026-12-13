import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadClothing } from "@/features/clothing/data";
import { ClothingPage } from "@/features/clothing/clothing-page";
import { clothingSearchSchema, compactClothingSearchMiddleware } from "@/features/clothing/search";
import { ClothingLoading, ClothingLoadError } from "@/features/clothing/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/clothing")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_clothing(), m.seo_clothing()),
  validateSearch: clothingSearchSchema,
  search: { middlewares: [compactClothingSearchMiddleware] },
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: ({ deps }: { deps: unknown }): ReturnType<typeof loadClothing> =>
    loadClothing(clothingSearchSchema.parse(deps).view),
  pendingComponent: ClothingLoading,
  errorComponent: ClothingError,
  component: ClothingRoute,
});

function ClothingRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <ClothingPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: shouldResetListScroll(search.layout) })
      }
    />
  );
}

function ClothingError() {
  const router = useRouter();
  return <ClothingLoadError onRetry={() => void router.invalidate()} />;
}
