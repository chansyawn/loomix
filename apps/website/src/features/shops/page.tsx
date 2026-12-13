import { m } from "@/paraglide/messages.js";
import type { Shop, ShopId } from "@loomix/schema/catalog";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import {
  ListResultsSummary,
  type FilterChip,
} from "@/features/wiki-pages/list-page/results-summary";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { PageEmpty } from "@/features/wiki-pages/page-states";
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
  const { rows, counts } = queryShopPrices(data, selection);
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
    <ListPage
      title={m.nav_shops()}
      layout="table"
      tabs={shops.map(({ id, name }) => ({ value: id, label: name }))}
      view={data.shop.id}
      onViewChange={onShopChange}
    >
      <ListToolbar
        title={m.nav_shops()}
        searchLabel={m.item_search_name()}
        placeholder={m.item_query_placeholder()}
        query={selection.q}
        onQueryChange={(q, replace) => change({ q }, replace)}
        filters={
          <ShopFilters options={filters} counts={counts} selection={selection} onChange={change} />
        }
      />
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
      ) : data.rowsByItemId.size ? (
        <ListEmpty title={m.search_item()} onClear={clearFilters} />
      ) : (
        <PageEmpty title={m.shop_no_prices()} />
      )}
    </ListPage>
  );
}
