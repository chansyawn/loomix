import { createFileRoute, useRouter } from "@tanstack/react-router";
import { loadPriceData } from "@/features/prices/data";
import { PricesPage } from "@/features/prices/page";
import { compactPriceSearch, priceSearchSchema } from "@/features/prices/query";
import { formatPageTitle, pageHead } from "@/features/site-seo/head";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";

export const Route = createFileRoute("/prices")({
  ssr: false,
  head: ({ match }) =>
    pageHead(
      match.fullPath,
      formatPageTitle("星布谷地价格查询"),
      "查询《星布谷地》的物品购买报价、格连商店和友邻衣橱回收价格。",
    ),
  validateSearch: priceSearchSchema,
  search: { middlewares: [compactPriceSearch] },
  staleTime: Infinity,
  loader: () => loadPriceData(),
  pendingComponent: PricesPending,
  errorComponent: PricesError,
  component: PricesRoute,
});

function PricesPending() {
  return <PricesPage search={Route.useSearch()} />;
}

function PricesRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PricesPage
      data={data}
      search={search}
      onChange={(next, replace) => void navigate({ search: next, replace, resetScroll: false })}
    />
  );
}

function PricesError() {
  const router = useRouter();
  return <ListLoadError title="价格资料暂时无法加载" onRetry={() => void router.invalidate()} />;
}
