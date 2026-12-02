import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadClothing } from "@/features/clothing/data";
import { ClothingPage } from "@/features/clothing/clothing-page";
import { clothingSearchSchema, compactClothingSearchMiddleware } from "@/features/clothing/search";
import { ClothingLoading, ClothingLoadError } from "@/features/clothing/states";
import { formatPageTitle, pageHead } from "@/infrastructure/seo/head";

export const Route = createFileRoute("/clothing")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地服饰图鉴"),
      "浏览《星布谷地》的服饰、套装和外观，按类别筛选或搜索名称，查看同套搭配及物品资料。",
    ),
  validateSearch: clothingSearchSchema,
  search: { middlewares: [compactClothingSearchMiddleware] },
  loader: () => loadClothing(),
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
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function ClothingError() {
  const router = useRouter();
  return <ClothingLoadError onRetry={() => void router.invalidate()} />;
}
