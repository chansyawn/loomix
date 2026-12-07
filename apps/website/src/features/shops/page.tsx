import { XIcon } from "lucide-react";
import type { Shop, ShopId } from "@loomix/schema/catalog";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import {
  ListResultsSummary,
  type FilterChip,
} from "@/features/wiki-pages/list-page/results-summary";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { Skeleton } from "@/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { type ShopPrices } from "./data";
import { ShopFilters } from "./filters";
import { dishRecycleRule } from "./price-values";
import {
  queryShopPrices,
  resolveShopSearch,
  shopFilterOptions,
  shopSortOptions,
  type ShopSearch,
} from "./query";
import { ShopPriceTable } from "./table";

export function ShopPageLoading() {
  return (
    <ListPage title="商店" loading>
      <Skeleton className="h-64 w-full max-w-5xl" />
    </ListPage>
  );
}

export function ShopPage({
  data,
  shops,
  itemName,
  search,
  onChange,
  onShopChange,
}: {
  data: ShopPrices;
  shops: readonly Shop[];
  itemName?: string;
  search: ShopSearch;
  onChange: (search: ShopSearch, replace?: boolean) => void;
  onShopChange: (shopId: ShopId) => void;
}) {
  const options = shopSortOptions(data);
  const filters = shopFilterOptions(data);
  const selection = resolveShopSearch(search, options, filters);
  const rows = queryShopPrices(data, selection);
  const located = selection.item === undefined ? undefined : (itemName ?? `物品 ${selection.item}`);
  const change = (patch: Partial<ShopSearch>, replace?: boolean) =>
    onChange({ ...selection, ...patch }, replace);
  const clearFilters = () => change({ q: "", category: "", quote: "", wearer: "" });
  const category = filters.categories.find(({ value }) => value === selection.category);
  const quote = filters.quotes.find(({ value }) => value === selection.quote);
  const wearer = filters.wearers.find(({ value }) => value === selection.wearer);
  const chips: FilterChip[] = [];
  if (!located) {
    if (selection.q.trim())
      chips.push({ key: "q", label: `搜索：${selection.q}`, remove: () => change({ q: "" }) });
    if (category)
      chips.push({
        key: "category",
        label: `类别：${category.label}`,
        remove: () => change({ category: "" }),
      });
    if (quote)
      chips.push({ key: "quote", label: quote.label, remove: () => change({ quote: "" }) });
    if (wearer)
      chips.push({ key: "wearer", label: wearer.label, remove: () => change({ wearer: "" }) });
  }

  return (
    <ListPage title={data.shop.name}>
      <Tabs
        className="max-w-5xl"
        value={data.shop.id}
        onValueChange={(value) => {
          const shop = shops.find(({ id }) => id === value);
          if (shop) onShopChange(shop.id);
        }}
      >
        <div className="w-fit max-w-full scrollbar-none overflow-x-auto rounded-2xl">
          <TabsList aria-label="切换商店" className="w-max">
            {shops.map(({ id, name }) => (
              <TabsTrigger key={id} value={id} className="flex-none">
                {name}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent key={data.shop.id} value={data.shop.id} className="min-w-0">
          <div className="grid gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchInput
                className="min-w-48 flex-1 sm:max-w-sm"
                ariaLabel="搜索物品名称"
                placeholder="搜索物品名称或拼音…"
                value={located ? "" : selection.q}
                onValueChange={(q, replace) => change({ q, item: undefined }, replace)}
              />
              {located && (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`清除定位 ${located}`}
                  onClick={() => change({ item: undefined })}
                >
                  {located}
                  <XIcon aria-hidden="true" data-icon="inline-end" />
                </Button>
              )}
              {!located && (
                <ShopFilters options={filters} selection={selection} onChange={change} />
              )}
            </div>
            {data.hasPurchase && data.shop.paymentNote && (
              <p className="text-xs text-muted-foreground">{data.shop.paymentNote}</p>
            )}
            {data.recycleKinds.has("ingredients") && (
              <p className="text-xs text-muted-foreground">{dishRecycleRule}</p>
            )}
            <ListResultsSummary
              total={rows.length}
              unit="个物品"
              chips={chips}
              onClear={chips.length ? clearFilters : undefined}
            />
            {rows.length > 0 ? (
              <ShopPriceTable
                data={data}
                rows={rows}
                options={options}
                search={selection}
                onSort={change}
              />
            ) : (
              <div className="flex flex-col items-center gap-2 py-10 text-sm text-muted-foreground">
                <p role="status">
                  {located
                    ? `「${located}」在这家商店暂无报价。`
                    : data.rows.size > 0
                      ? "没有找到匹配的物品。"
                      : "这家商店暂无价格资料。"}
                </p>
                {chips.length > 0 && (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    清除条件
                  </Button>
                )}
              </div>
            )}
            {(data.hasPurchase || data.hasRecycle) && (
              <p className="text-xs text-muted-foreground">
                {data.hasPurchase && "购买报价来自商品配置，实际供应以游戏为准。"}
                {data.hasRecycle && "回收配置金额和星级估价仅供查询，可售资格以游戏为准。"}
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </ListPage>
  );
}
