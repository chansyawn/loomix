import { m } from "@/paraglide/messages.js";
import { categoryNames } from "@/features/omnidex/category";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { OmnidexNameCell } from "@/features/omnidex/table-columns";
import { ResultsTable } from "@/features/wiki-pages/list-page/results-table";
import { VirtualTableBody } from "@/features/wiki-pages/list-page/virtual-table-body";
import { MarketHeading } from "@/features/market/heading";
import { ShopMarketCell, type ShopMarket } from "@/features/market/shop";
import { TableHead, TableCell, TableRow } from "@/ui/components/table";
import type { ShopView, ShopRow } from "./data";
import { CompactSellValue, MissingPrice, SellValue } from "./price-values";
import { ShopOffers } from "./purchase-quotes";
import type { ShopSearch, shopSortOptions } from "./query";
import { PriceSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";
import { shopColumns } from "./table-columns";

function categoryNote(row: ShopRow) {
  if (!row.clothing) return categoryNames[row.category];
  const wearer = row.clothing.wearer === "neighbor" ? m.neighbor_model() : m.player_model();
  return [wearer, row.clothing.category?.label].filter(Boolean).join(" · ");
}

function ShopSellPrice({ sell, shopName }: { sell: ShopRow["sell"]; shopName: string }) {
  if (!sell) return <MissingPrice />;
  if (sell.price.kind !== "creatureStars") return <SellValue {...sell} />;
  return (
    <div className="@container/price">
      <div className="@min-[10rem]/price:hidden">
        <CompactSellValue {...sell} shopName={shopName} />
      </div>
      <div className="@max-[10rem]/price:hidden">
        <SellValue {...sell} />
      </div>
    </div>
  );
}

export function ShopPriceTable({
  data,
  rows,
  options,
  search,
  onSort,
  market,
}: {
  data: ShopView;
  rows: ShopRow[];
  options: ReturnType<typeof shopSortOptions>;
  search: ShopSearch;
  onSort: SortChange;
  market?: ShopMarket;
}) {
  const { hasPurchase, hasSell } = data;
  // 用整家商店的报价确定列宽，避免切换购买来源时表格跳动。
  const columns = shopColumns({
    hasPurchase,
    hasSell,
    market: market?.desktop,
    multipleOffers: Array.from(data.rowsByItemId.values()).some((row) => row.purchase.length > 1),
  });
  return (
    <ResultsTable
      resultKey={JSON.stringify(search)}
      label={m.shop_prices({ name: data.shop.name })}
      regionLabel={m.shop_table({ name: data.shop.name })}
      columns={columns}
      rowCount={rows.length}
      header={
        <TableRow aria-rowindex={1}>
          <ToggleSortHeader label={m.shop_item()} sort="name" selection={search} onSort={onSort} />
          {hasPurchase && (
            <PriceSortHeader
              label={m.shop_purchase_price()}
              hint={m.currency_sort_explanation()}
              options={options.purchase}
              selection={search}
              onSort={onSort}
            />
          )}
          {market?.desktop && (
            <TableHead scope="col" className="text-center">
              <MarketHeading
                kind="shop"
                board={market.stamp}
                loading={market.loading}
                className="justify-center"
              >
                {m.market_shops()}
              </MarketHeading>
            </TableHead>
          )}
          {hasSell && (
            <ToggleSortHeader
              label={m.shop_sell_price()}
              sort={options.sell}
              selection={search}
              onSort={onSort}
            />
          )}
        </TableRow>
      }
    >
      <VirtualTableBody
        rows={rows}
        columnCount={columns.length}
        renderCells={(row) => (
          <>
            <TableCell>
              <OmnidexNameCell
                record={row}
                note={categoryNote(row)}
                thumbnailSize={row.thumbnailSize}
                location={
                  row.hasDetail ? priceEntryLocation(row.id, row.purchase.length > 0) : undefined
                }
              />
            </TableCell>
            {hasPurchase && (
              <TableCell className="text-center wrap-anywhere whitespace-normal">
                <ShopOffers quotes={row.purchase} shop={data.shop} />
                {market && !market.desktop && (
                  <div>
                    <ShopMarketCell market={market} row={data.rowsByItemId.get(row.id)!} compact />
                  </div>
                )}
              </TableCell>
            )}
            {market?.desktop && (
              <TableCell className="text-center wrap-anywhere whitespace-normal">
                <ShopMarketCell market={market} row={data.rowsByItemId.get(row.id)!} />
              </TableCell>
            )}
            {hasSell && (
              <TableCell className="text-center wrap-anywhere whitespace-normal">
                <ShopSellPrice sell={row.sell} shopName={data.shop.name} />
              </TableCell>
            )}
          </>
        )}
      />
    </ResultsTable>
  );
}
