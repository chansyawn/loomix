import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { loadShops, selectShop } from "@/features/shops/data";
import {
  shopIdFromSlug,
  shopCanonicalPath,
  shopLocation,
  shopsPath,
} from "@/features/shops/location";
import { ShopPage, ShopPageLoading } from "@/features/shops/page";
import { compactShopSearch, shopSearchSchema } from "@/features/shops/query";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { Button } from "@/ui/components/button";

export const Route = createFileRoute("/shops/$shopSlug")({
  ssr: false,
  staticData: {
    detailNavigation: { activePath: shopsPath, ReturnLink: ShopsLink },
  },
  validateSearch: shopSearchSchema,
  search: { middlewares: [compactShopSearch] },
  staleTime: Infinity,
  loader: async ({ params }) => {
    const id = shopIdFromSlug(params.shopSlug);
    if (!id) throw notFound();
    const catalog = await loadShops();
    const data = selectShop(catalog, id);
    if (!data) throw notFound();
    const navigation: DetailNavigationData = { title: data.shop.name };
    return { data, navigation, shops: catalog.visibleShops, items: catalog.listed };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { shop } = loaderData.data;
    return pageHead(
      shopCanonicalPath(shop.id),
      formatPageTitle(shop.name),
      `查询《星布谷地》${shop.name}的物品价格与计价方式。`,
    );
  },
  pendingComponent: ShopPageLoading,
  errorComponent: ShopError,
  notFoundComponent: ShopNotFound,
  component: ShopRoute,
});

function ShopsLink(props: Omit<ComponentProps<"a">, "href">) {
  return <Link {...props} to={shopsPath} />;
}

function ShopRoute() {
  const { data, shops, items } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ShopPage
      data={data}
      shops={shops}
      itemName={search.item === undefined ? undefined : items.get(search.item)?.name}
      search={search}
      onChange={(next, replace) => void navigate({ search: next, replace, resetScroll: false })}
      onShopChange={(id) => void navigate(shopLocation(id))}
    />
  );
}

function ShopNotFound() {
  return (
    <PageNotFound
      title="未找到有报价的商店"
      action={
        <Button nativeButton={false} render={<ShopsLink />}>
          返回商店
        </Button>
      }
    />
  );
}

function ShopError() {
  const router = useRouter();
  return <ListLoadError title="商店资料暂时无法加载" onRetry={() => void router.invalidate()} />;
}
