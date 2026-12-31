import { usePageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { createFileRoute, Link, notFound, useRouterState } from "@tanstack/react-router";
import { shopHead } from "@/features/site-seo/head";
import { loadShop } from "@/features/shops/data";
import { shopColumns } from "@/features/shops/table-columns";
import {
  defaultShopId,
  shopIdFromPath,
  shopIdFromSlug,
  shopCanonicalPath,
  shopLocation,
  shopsPath,
} from "@/features/shops/location";
import { ShopPage } from "@/features/shops/page";
import { CropPlaceholder } from "@/features/market/loading";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { Skeleton } from "@/ui/components/skeleton";
import { compactShopSearch, shopFilterFields, shopSearchSchema } from "@/features/shops/query";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { Button } from "@/ui/components/button";
import { fromMd, useMediaQuery } from "@/ui/hooks/use-media-query";

export const Route = createFileRoute("/shops/$shopSlug")({
  staticData: {
    siteNavigation: { activePath: shopsPath },
  },
  validateSearch: shopSearchSchema,
  search: { middlewares: [compactShopSearch] },
  loader: ({ params }) => {
    const id = shopIdFromSlug(params.shopSlug);
    if (!id) throw notFound();
    return loadShop(id);
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { shop } = loaderData;
    return shopHead(shopCanonicalPath(shop.id), shop.name);
  },
  pendingComponent: ShopLoading,
  errorComponent: ShopError,
  notFoundComponent: ShopNotFound,
  component: ShopRoute,
});

function ShopLoading() {
  const desktop = useMediaQuery(fromMd);
  const location = useRouterState({ select: (state) => state.location });
  const search = shopSearchSchema.parse(location.search);
  const id = shopIdFromPath(location.pathname);
  if (id === defaultShopId && search.view === "crops")
    return (
      <ListPage title={m.nav_shops()} layout="table" loading tabPlaceholder>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex h-17 flex-wrap items-center justify-between gap-x-2 @xl/page:h-9">
            <Skeleton className="h-3 w-1/3 max-w-32" />
            <Skeleton className="order-last h-4 w-32 @xl/page:order-0" />
            <Skeleton className="h-8 w-1/2 max-w-40" />
          </div>
          <CropPlaceholder />
        </div>
      </ListPage>
    );
  const fields = shopFilterFields(id);
  const selectedCount = fields.filter((field) => search[field]).length;
  return (
    <ListLoading
      toolbar={{
        title: m.nav_shops(),
        searchLabel: m.item_search_name(),
        query: search.q,
        filters: fields.length > 0 && <ListFilterButton count={selectedCount} disabled />,
      }}
      selectedCount={selectedCount}
      columns={shopColumns({
        market: desktop && id === defaultShopId,
        hasPurchase: true,
        hasSell: id === "glennsGoods" || id === "neighborWardrobe",
        multipleOffers: id === "glennsGoods",
      })}
      tabPlaceholder
    />
  );
}

function ShopRoute() {
  const view = usePageView(Route.useLoaderData().view);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ShopPage
      data={view.currentShop}
      shops={view.visibleShops}
      search={search}
      onChange={(next, replace) => void navigate({ search: next, replace, resetScroll: false })}
      onShopChange={(id) =>
        id === "crops"
          ? void navigate({ ...shopLocation(defaultShopId), search: { view: "crops" } })
          : void navigate(shopLocation(id))
      }
    />
  );
}

function ShopNotFound() {
  return (
    <PageNotFound
      title={m.priced_shop_missing()}
      action={
        <Button variant="primary" nativeButton={false} render={<Link to={shopsPath} />}>
          {m.back_to_shops()}
        </Button>
      }
    />
  );
}

function ShopError() {
  return <PageLoadError title={m.shop_error()} />;
}
