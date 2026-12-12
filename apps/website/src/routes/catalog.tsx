import { m } from "@/paraglide/messages.js";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadCatalogBrowse } from "@/features/omnidex/browse/data";
import { CatalogPage } from "@/features/omnidex/browse/page";
import {
  catalogSearchSchema,
  compactCatalogSearchMiddleware,
} from "@/features/omnidex/browse/search";
import { CatalogLoading } from "@/features/omnidex/browse/states";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";

export const Route = createFileRoute("/catalog")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地万象收藏图鉴"),
      "浏览《星布谷地》的家具、服饰、生物、植物、菜肴和杂物，按分类筛选或搜索名称，打开条目查看详细资料。",
    ),
  validateSearch: catalogSearchSchema,
  search: { middlewares: [compactCatalogSearchMiddleware] },
  loader: () => loadCatalogBrowse(),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogRoute,
});
function CatalogRoute() {
  const data = Route.useLoaderData(),
    search = Route.useSearch(),
    navigate = Route.useNavigate();
  return (
    <CatalogPage
      data={data}
      search={search}
      onSearchChange={(update, replace = false) =>
        navigate({ search: update, replace, resetScroll: true })
      }
    />
  );
}
function CatalogError() {
  const router = useRouter();
  return <ListLoadError title={m.catalog_error()} onRetry={() => void router.invalidate()} />;
}
