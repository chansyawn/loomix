import { m } from "@/paraglide/messages.js";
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
import { type ShopView } from "./data";
import { ShopFilters } from "./filters";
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
    <ListPage title={m.nav_shops()} loading>
      <Skeleton className="h-64 w-full max-w-5xl" />
    </ListPage>
  );
}

export function ShopPage({
  data,
  shops,
  search,
  onChange,
  onShopChange,
}: {
  data: ShopView;
  shops: readonly Shop[];
  search: ShopSearch;
  onChange: (search: ShopSearch, replace?: boolean) => void;
  onShopChange: (shopId: ShopId) => void;
}) {
  const options = shopSortOptions(data);
  const filters = shopFilterOptions(data);
  const selection = resolveShopSearch(search, options, filters);
  const rows = queryShopPrices(data, selection);
  const change = (patch: Partial<ShopSearch>, replace?: boolean) =>
    onChange({ ...selection, ...patch }, replace);
  const clearFilters = () => change({ q: "", category: "", quote: "", wearer: "" });
  const category = filters.categories.find(({ value }) => value === selection.category);
  const quote = filters.quotes.find(({ value }) => value === selection.quote);
  const wearer = filters.wearers.find(({ value }) => value === selection.wearer);
  const chips: FilterChip[] = [];
  if (selection.q.trim())
    chips.push({
      key: "q",
      label: m.search_chip({ query: selection.q }),
      remove: () => change({ q: "" }),
    });
  if (category)
    chips.push({
      key: "category",
      label: m.category_chip({ category: category.label }),
      remove: () => change({ category: "" }),
    });
  if (quote) chips.push({ key: "quote", label: quote.label, remove: () => change({ quote: "" }) });
  if (wearer)
    chips.push({ key: "wearer", label: wearer.label, remove: () => change({ wearer: "" }) });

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
          <TabsList aria-label={m.shop_switch()} className="w-max">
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
                ariaLabel={m.item_search_name()}
                placeholder={m.item_query_placeholder()}
                value={selection.q}
                onValueChange={(q, replace) => change({ q }, replace)}
              />
              <ShopFilters options={filters} selection={selection} onChange={change} />
            </div>
          </div>
          <ListResultsSummary
            total={rows.length}
            unit={m.label_unit_items()}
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
                {data.rowsByItemId.size > 0 ? m.shop_no_items() : m.shop_no_prices()}
              </p>
              {chips.length > 0 && (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {m.clear_conditions()}
                </Button>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </ListPage>
  );
}
