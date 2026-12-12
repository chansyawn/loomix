import { m } from "@/paraglide/messages.js";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { pageHead } from "@/features/site-seo/head";
import type { DetailNavigationData } from "@/features/site-shell/navigation";
import { loadShop } from "@/features/shops/data";
import {
  shopIdFromSlug,
  shopCanonicalPath,
  shopLocation,
  shopsPath,
} from "@/features/shops/location";
import { ShopPage } from "@/features/shops/page";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { Skeleton } from "@/ui/components/skeleton";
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
    const { currentShop: data, visibleShops: shops } = await loadShop(id);
    const navigation: DetailNavigationData = { title: data.shop.name };
    return { data, navigation, shops };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { shop } = loaderData.data;
    return pageHead(shopCanonicalPath(shop.id), shop.name, m.seo_shop({ name: shop.name }));
  },
  pendingComponent: () => (
    <ListPage title={m.nav_shops()} loading>
      <Skeleton className="h-64 w-full max-w-5xl" />
    </ListPage>
  ),
  errorComponent: ShopError,
  notFoundComponent: ShopNotFound,
  component: ShopRoute,
});

function ShopsLink(props: Omit<ComponentProps<"a">, "href">) {
  return <Link {...props} to={shopsPath} />;
}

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
        <Button nativeButton={false} render={<ShopsLink />}>
          {m.back_to_shops()}
        </Button>
      }
    />
  );
}

function ShopError() {
  const router = useRouter();
  return <ListLoadError title={m.shop_error()} onRetry={() => void router.invalidate()} />;
}
