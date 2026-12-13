import { withNameSearch } from "@/features/name-search/matcher";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { shopHead } from "@/features/site-seo/head";
import { useResource } from "@/features/resources/use-resource";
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
  staticData: {
    siteNavigation: { activePath: shopsPath },
  },
  validateSearch: shopSearchSchema,
  search: { middlewares: [compactShopSearch] },
  staleTime: Infinity,
  loader: async ({ params }) => {
    const id = shopIdFromSlug(params.shopSlug);
    if (!id) throw notFound();
    if (import.meta.env.SSR && __WEBSITE_SHOPS__) {
      const shop = __WEBSITE_SHOPS__[getLocale()].find((entry) => entry.id === id);
      if (!shop) throw notFound();
      return { shop, data: null };
    }
    const data = await withNameSearch(loadShop(id));
    return { shop: data.currentShop.shop, data: import.meta.env.SSR ? null : data };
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

function ShopLoading({ title = m.nav_shops() }: { title?: string }) {
  return (
    <ListLoading
      toolbar={{
        title,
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
  );
}

function ShopRoute() {
  const { shop, data } = Route.useLoaderData();
  const resource = useResource(data ? undefined : () => withNameSearch(loadShop(shop.id)));
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  if (resource?.status === "error") return <ShopError />;
  const view = data ?? (resource?.status === "ready" ? resource.value : null);
  if (!view) return <ShopLoading title={shop.name} />;
  return (
    <ShopPage
      data={view.currentShop}
      shops={view.visibleShops}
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
