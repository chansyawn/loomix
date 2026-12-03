import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadFurniture } from "@/features/omnidex/furniture/data";
import { FurniturePage } from "@/features/omnidex/furniture/furniture-page";
import {
  furnitureSearchSchema,
  compactFurnitureSearchMiddleware,
} from "@/features/omnidex/furniture/search";
import { FurnitureLoading, FurnitureLoadError } from "@/features/omnidex/furniture/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/furniture")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地家具图鉴"),
      "查询《星布谷地》的家具与套组，按类别、品阶、颜色和材质筛选家具，查看同套家具和物品资料。",
    ),
  validateSearch: furnitureSearchSchema,
  search: { middlewares: [compactFurnitureSearchMiddleware] },
  loader: () => loadFurniture(),
  pendingComponent: FurnitureLoading,
  errorComponent: FurnitureError,
  component: FurnitureRoute,
});

function FurnitureRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <FurniturePage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}

function FurnitureError() {
  const router = useRouter();
  return <FurnitureLoadError onRetry={() => void router.invalidate()} />;
}
