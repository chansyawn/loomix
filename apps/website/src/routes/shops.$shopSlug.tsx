import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { pageHead } from "@/features/site-seo/head";
import { loadShop } from "@/features/shops/data";
import {
  shopIdFromSlug,
  shopCanonicalPath,
  shopLocation,
  shopsPath,
} from "@/features/shops/location";
import { ShopPage } from "@/features/shops/page";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { compactShopSearch, shopSearchSchema } from "@/features/shops/query";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { Button } from "@/ui/components/button";

export const Route = createFileRoute("/shops/$shopSlug")({
  ssr: false,
  staticData: {
    siteNavigation: { activePath: shopsPath },
  },
  validateSearch: shopSearchSchema,
  search: { middlewares: [compactShopSearch] },
  staleTime: Infinity,
  loader: async ({ params }) => {
    const id = shopIdFromSlug(params.shopSlug);
    if (!id) throw notFound();
    const { currentShop: data, visibleShops: shops } = await withNameSearch(loadShop(id));
    return { data, shops };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { shop } = loaderData.data;
    return pageHead(shopCanonicalPath(shop.id), shop.name, m.seo_shop({ name: shop.name }));
  },
  pendingComponent: () => (
    <ListLoading
      toolbar={{
        title: m.nav_shops(),
        searchLabel: m.item_search_name(),
        placeholder: m.item_query_placeholder(),
        query: "",
      }}
      selectedFilters={[]}
      columns={[
        { id: "name", header: m.name(), width: 216 },
        { id: "purchase", header: m.purchase_offer(), width: 176, numeric: true },
        { id: "sell", header: m.sell_price(), width: 96, numeric: true },
      ]}
      tabPlaceholder
    />
  ),
  errorComponent: ShopError,
  notFoundComponent: ShopNotFound,
  component: ShopRoute,
});

function ShopRoute() {
  const { data, shops } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ShopPage
      data={data}
      shops={shops}
      search={search}
      onChange={(next, replace) => void navigate({ search: next, replace, resetScroll: false })}
      onShopChange={(id) => void navigate(shopLocation(id))}
    />
  );
}

function ShopNotFound() {
  return (
    <PageNotFound
      title={m.priced_shop_missing()}
      action={
        <Button nativeButton={false} render={<Link to={shopsPath} />}>
          {m.back_to_shops()}
        </Button>
      }
    />
  );
}

function ShopError() {
  return <PageLoadError title={m.shop_error()} />;
}
