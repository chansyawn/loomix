import { useContext } from "react";
import { createPortal } from "react-dom";
import type { Shop, ShopId } from "@loomix/schema/catalog";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { useGameServer } from "@/features/game-server/use-game-server";
import { Button } from "@/ui/components/button";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import type { FilterChip } from "@/features/wiki-pages/list-page/filter-summary";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { type ShopView } from "./data";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { shopGuides } from "./guides";
import { ShopFilters } from "./filters";
import {
  queryShopPrices,
  resolveShopSearch,
  shopFilterOptions,
  shopSortOptions,
  shopMarketFilters,
  type ShopSearch,
} from "./query";
import { defaultShopId } from "./location";
import { CropMarket } from "@/features/market/crop-table";
import { hasMarketData } from "@loomix/schema/market";
import { emptyLabel } from "@/features/market/display";
import { ShopMarketPanel, useShopMarket } from "@/features/market/shop";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import { ShopPriceTable } from "./table";

function ShopMarketAction() {
  const header = useContext(HeaderActionsContext);
  const market = starmigoMarket(useGameServer());
  if (!header) return null;
  return createPortal(
    <HeaderAction
      label={m.starmigo_market()}
      external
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
  onShopChange: (shopId: ShopId | "crops") => void;
}) {
  const server = useGameServer();
  const main = data.shop.id === defaultShopId;
  const crops = main && search.view === "crops";
  const tabs: PageTab<ShopId | "crops">[] = [];
  for (const { id, name } of shops) {
    tabs.push({ value: id, label: name });
    if (id === defaultShopId) tabs.push({ value: "crops", label: m.market_crops() });
  }
  return (
    <ListPage
      title={m.nav_shops()}
      layout="table"
      tabs={tabs}
      view={crops ? "crops" : data.shop.id}
      onViewChange={onShopChange}
    >
      {main && <ShopMarketAction />}
      {crops ? (
        <CropMarket
          search={search}
          change={(patch, replace) => onChange({ ...search, ...patch }, replace)}
        />
      ) : (
        <ShopPrices
          key={main ? server : data.shop.id}
          data={data}
          search={search}
          onChange={onChange}
        />
      )}
    </ListPage>
  );
}

function ShopPrices({
  data,
  search,
  onChange,
}: {
  data: ShopView;
  search: ShopSearch;
  onChange: (search: ShopSearch, replace?: boolean) => void;
}) {
  const market = useShopMarket(data.shop.id === defaultShopId);
  const options = shopSortOptions(data);
  const filters = shopFilterOptions(data);
  const selection = resolveShopSearch(search, options, filters);
  const { rows, counts } = queryShopPrices(data, selection, market?.items);
  const change = (patch: Partial<ShopSearch>, replace?: boolean) =>
    onChange({ ...selection, ...patch }, replace);
  const emptyFilters = {
    category: "",
    quote: "",
    position: "",
    wearer: "",
    market: undefined,
  } as const;
  const clearFilters = () => change(emptyFilters);
  const category = filters.categories.find(({ value }) => value === selection.category);
  const quote = filters.quotes.find(({ value }) => value === selection.quote);
  const position = filters.positions.find(({ value }) => value === selection.position);
  const wearer = filters.wearers.find(({ value }) => value === selection.wearer);
  const chips: FilterChip[] = [];
  const option = market && shopMarketFilters().find((o) => o.value === selection.market);
  const clearMarket = () => change({ market: undefined });
  const waiting = option && market?.loading;
  const unavailable =
    option && !waiting && ![market?.data?.furniture, market?.data?.clothing].some(hasMarketData);
  if (option) chips.push({ key: "market", label: option.label, remove: clearMarket });
  if (category)
    chips.push({
      key: "category",
      label: m.category_chip({ category: category.label }),
      remove: () => change({ category: "" }),
    });
  if (quote) chips.push({ key: "quote", label: quote.label, remove: () => change({ quote: "" }) });
  if (position)
    chips.push({ key: "position", label: position.label, remove: () => change({ position: "" }) });
  if (wearer)
    chips.push({ key: "wearer", label: wearer.label, remove: () => change({ wearer: "" }) });

  return (
    <>
      {market && (
        <ShopMarketPanel
          market={market}
          codes={selection.market === "coded"}
          hasRows={rows.length > 0}
        />
      )}
      <GuideDialog header pages={shopGuides(data.shop.id, selection.category)} />
      <ListToolbar
        summary={{
          total: rows.length,
          chips,
          onClear: clearFilters,
          formatTotal: waiting ? () => m.loading() : unavailable ? () => "—" : undefined,
        }}
        title={m.nav_shops()}
        searchLabel={m.item_search_name()}
        query={selection.q}
        onQueryChange={(q, replace) => change({ q }, replace)}
        filters={
          <ShopFilters
            options={filters}
            showMarket={!!market}
            counts={counts}
            selection={selection}
            total={rows.length}
            selectedCount={chips.length}
            onChange={change}
            onClear={clearFilters}
          />
        }
      />
      {waiting ? null : unavailable ? (
        <PageEmpty
          title={market?.stamp ? emptyLabel(market.stamp.status) : option.label}
          action={
            <Button onClick={clearMarket}>
              {m.filter_clear_group({ label: m.market_shops() })}
            </Button>
          }
        />
      ) : rows.length > 0 ? (
        <ShopPriceTable
          data={data}
          rows={rows}
          options={options}
          search={selection}
          onSort={change}
          market={market}
        />
      ) : data.rowsByItemId.size ? (
        <ListEmpty title={m.search_item()} onClear={() => change({ ...emptyFilters, q: "" })} />
      ) : (
        <PageEmpty title={m.shop_no_prices()} />
      )}
    </>
  );
}
