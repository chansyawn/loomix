import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadCatalogOverview } from "@/features/omnidex-loader";
import { CatalogPage } from "@/features/catalog/page";
import { ConceptIcons } from "@/features/omnidex/concept-icon";
import { catalogSearchSchema, compactCatalogSearchMiddleware } from "@/features/catalog/search";
import { CatalogLoading } from "@/features/catalog/states";
import { ListLoadError } from "@/features/list-page/states";
export const Route = createFileRoute("/catalog")({
  ssr: false,
  validateSearch: catalogSearchSchema,
  search: { middlewares: [compactCatalogSearchMiddleware] },
  loader: () => loadCatalogOverview(),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogRoute,
});
function CatalogRoute() {
  const data = Route.useLoaderData(),
    search = Route.useSearch(),
    navigate = Route.useNavigate();
  return (
    <ConceptIcons value={data.view.conceptIcons}>
      <CatalogPage
        data={data}
        search={search}
        onSearchChange={(update, replace = false) =>
          navigate({ search: update, replace, resetScroll: true })
        }
      />
    </ConceptIcons>
  );
}
function CatalogError() {
  const router = useRouter();
  return <ListLoadError title="全部图鉴暂时无法加载" onRetry={() => void router.invalidate()} />;
}
