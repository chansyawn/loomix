import { m } from "@/paraglide/messages.js";
import type { ShopId } from "@loomix/schema/catalog";
import { categoryNames } from "@/features/omnidex/category";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { OmnidexNameCell } from "@/features/omnidex/table-columns";
import { TextCell } from "@/features/wiki-pages/list-page/table-columns";
import { ResultsTable } from "@/features/wiki-pages/list-page/results-table";
import { VirtualTableBody } from "@/features/wiki-pages/list-page/virtual-table-body";
import { TableCell, TableHead, TableRow } from "@/ui/components/table";
import type { ShopView, ShopRow } from "./data";
import { MissingPrice, SellValue } from "./price-values";
import { PurchaseQuotes } from "./purchase-quotes";
import type { ShopSearch, shopSortOptions } from "./query";
import { PriceSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";

const wearerNames = {
  get player() {
    return m.player_clothing();
  },
  get neighbor() {
    return m.neighbor_outfit();
  },
} as const;
const nameWidths = {
  glennsGoods: 240,
  loomixMart: 216,
  neighborWardrobe: 184,
  galacticBazaar: 224,
  giftarium: 160,
} satisfies Record<ShopId, number>;

export function ShopPriceTable({
  data,
  rows,
  options,
  search,
  onSort,
}: {
  data: ShopView;
  rows: ShopRow[];
  options: ReturnType<typeof shopSortOptions>;
  search: ShopSearch;
  onSort: SortChange;
}) {
  const { hasPurchase, hasSell } = data;
  const shopId = data.shop.id;
  const wardrobe = shopId === "neighborWardrobe";
  const glenns = shopId === "glennsGoods";
  const categoryColumn = glenns ? "omnidex" : wardrobe ? "wardrobe" : undefined;
  let purchaseWidth = 96;
  for (const { purchase } of data.rowsByItemId.values()) {
    const needsDetailedCell = purchase.some(
      ({ price, note }) => price.kind !== "fixed" || (!glenns && note !== undefined),
    );
    const width = needsDetailedCell ? 176 : glenns ? 16 + 64 * purchase.length : 96;
    purchaseWidth = Math.max(purchaseWidth, width);
  }
  const columns = [
    { id: "name", width: nameWidths[shopId] },
    ...(categoryColumn ? [{ id: "category", width: wardrobe ? 80 : 72 }] : []),
    ...(wardrobe ? [{ id: "wearer", width: 80 }] : []),
    ...(hasPurchase ? [{ id: "purchase", width: purchaseWidth }] : []),
    ...(hasSell
      ? [{ id: "sell", width: data.sortableSellKinds.has("creatureStars") ? 176 : 96 }]
      : []),
  ];
  return (
    <ResultsTable
      resultKey={JSON.stringify(search)}
      label={m.shop_prices({ name: data.shop.name })}
      regionLabel={m.shop_table({ name: data.shop.name })}
      columns={columns}
      rowCount={rows.length}
      header={
        <TableRow aria-rowindex={1}>
          <ToggleSortHeader label={m.name()} sort="name" selection={search} onSort={onSort} />
          {categoryColumn && (
            <TableHead scope="col">
              {categoryColumn === "omnidex" ? m.category() : m.clothing_category()}
            </TableHead>
          )}
          {wardrobe && <TableHead scope="col">{m.wardrobe_wearer()}</TableHead>}
          {hasPurchase && (
            <PriceSortHeader
              label={m.purchase_offer()}
              hint={m.currency_sort_explanation()}
              options={options.purchase}
              selection={search}
              onSort={onSort}
            />
          )}
          {hasSell && (
            <ToggleSortHeader
              label={m.sell_price()}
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
        estimate={hasPurchase ? 72 : 52}
        renderCells={(row) => (
          <>
            <TableCell>
              <OmnidexNameCell
                record={row}
                thumbnailSize={row.thumbnailSize}
                location={
                  row.hasDetail ? priceEntryLocation(row.id, row.purchase.length > 0) : undefined
                }
              />
            </TableCell>
            {categoryColumn && (
              <TableCell>
                <TextCell
                  value={
                    categoryColumn === "omnidex"
                      ? categoryNames[row.category]
                      : row.clothing?.category?.label
                  }
                />
              </TableCell>
            )}
            {categoryColumn === "wardrobe" && (
              <TableCell>
                <TextCell value={row.clothing ? wearerNames[row.clothing.wearer] : null} />
              </TableCell>
            )}
            {hasPurchase && (
              <TableCell className="wrap-anywhere whitespace-normal">
                {row.purchase.length ? (
                  <PurchaseQuotes quotes={row.purchase} shop={data.shop} />
                ) : (
                  <MissingPrice />
                )}
              </TableCell>
            )}
            {hasSell && (
              <TableCell className="wrap-anywhere whitespace-normal">
                {row.sell ? <SellValue {...row.sell} /> : <MissingPrice />}
              </TableCell>
            )}
          </>
        )}
      />
    </ResultsTable>
  );
}
