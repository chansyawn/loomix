import { useContext } from "react";
import { createPortal } from "react-dom";
import type { Shop, ShopId } from "@loomix/schema/catalog";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { useGameServer } from "@/features/game-server/use-game-server";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import type { FilterChip } from "@/features/wiki-pages/list-page/filter-summary";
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

function ShopMarketAction() {
  const header = useContext(HeaderActionsContext);
  const market = starmigoMarket(useGameServer());
  if (!header) return null;
  return createPortal(
    <HeaderAction
      label={`${m.starmigo_market()} ↗`}
      aria-label={`${m.starmigo_market()} · ${market.platform}`}
      nativeButton={false}
      role="link"
      render={<a {...market.link} />}
    >
      <img src={market.icon} alt="" className="size-7 shrink-0" />
    </HeaderAction>,
    header,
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
  const { rows, counts } = queryShopPrices(data, selection);
  const change = (patch: Partial<ShopSearch>, replace?: boolean) =>
    onChange({ ...selection, ...patch }, replace);
  const emptyFilters = { category: "", quote: "", position: "", level: null, wearer: "" } as const;
  const clearFilters = () => change(emptyFilters);
  const category = filters.categories.find(({ value }) => value === selection.category);
  const quote = filters.quotes.find(({ value }) => value === selection.quote);
  const position = filters.positions.find(({ value }) => value === selection.position);
  const level = filters.levels.find(({ value }) => Number(value) === selection.level);
  const wearer = filters.wearers.find(({ value }) => value === selection.wearer);
  const chips: FilterChip[] = [];
  if (category)
    chips.push({
      key: "category",
      label: m.category_chip({ category: category.label }),
      remove: () => change({ category: "" }),
    });
  if (quote) chips.push({ key: "quote", label: quote.label, remove: () => change({ quote: "" }) });
  if (position)
    chips.push({ key: "position", label: position.label, remove: () => change({ position: "" }) });
  if (level)
    chips.push({ key: "level", label: level.label, remove: () => change({ level: null }) });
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
      {data.shop.id === "glennsGoods" && <ShopMarketAction />}
      <ListToolbar
        summary={{ total: rows.length, chips, onClear: clearFilters }}
        title={m.nav_shops()}
        searchLabel={m.item_search_name()}
        query={selection.q}
        onQueryChange={(q, replace) => change({ q }, replace)}
        filters={
          <ShopFilters
            options={filters}
            counts={counts}
            selection={selection}
            total={rows.length}
            selectedCount={chips.length}
            onChange={change}
            onClear={clearFilters}
          />
        }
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
        <ListEmpty title={m.search_item()} onClear={() => change({ ...emptyFilters, q: "" })} />
      ) : (
        <PageEmpty title={m.shop_no_prices()} />
      )}
    </ListPage>
  );
}
