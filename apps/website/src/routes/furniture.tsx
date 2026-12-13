import { m } from "@/paraglide/messages.js";
import { shouldResetListScroll } from "@/features/wiki-pages/list-page/use-list-layout";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import { loadFurniture } from "@/features/furniture/data";
import { FurniturePage } from "@/features/furniture/furniture-page";
import {
  furnitureSearchSchema,
  compactFurnitureSearchMiddleware,
} from "@/features/furniture/search";
import { FurnitureLoading, FurnitureLoadError } from "@/features/furniture/states";
import { pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/furniture")({
  ssr: false,
  head: ({ match }) => pageHead(match.fullPath, m.nav_furniture(), m.seo_furniture()),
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
        navigate({ search: update, replace, resetScroll: shouldResetListScroll(search.layout) })
      }
    />
  );
}

function FurnitureError() {
  const router = useRouter();
  return <FurnitureLoadError onRetry={() => void router.invalidate()} />;
}
