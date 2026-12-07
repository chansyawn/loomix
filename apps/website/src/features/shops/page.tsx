import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import type { Shop } from "@loomix/schema/catalog";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { Skeleton } from "@/ui/components/skeleton";
import { type ShopPrices } from "./data";
import { shopLocation } from "./location";
import { dishRecycleRule } from "./price-values";
import { queryShopPrices, resolveShopSearch, shopSortOptions, type ShopSearch } from "./query";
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
}: {
  data: ShopPrices;
  shops: readonly Shop[];
  itemName?: string;
  search: ShopSearch;
  onChange: (search: ShopSearch, replace?: boolean) => void;
}) {
  const options = shopSortOptions(data);
  const selection = resolveShopSearch(search, options);
  const rows = queryShopPrices(data, selection);
  const located = selection.item === undefined ? undefined : (itemName ?? `物品 ${selection.item}`);

  return (
    <ListPage title={data.shop.name}>
      <div className="grid max-w-5xl gap-2.5">
        <nav aria-label="切换商店" className="flex flex-wrap gap-1.5">
          {shops.map(({ id, name }) => (
            <Button
              key={id}
              size="sm"
              variant={id === data.shop.id ? "default" : "outline"}
              nativeButton={false}
              render={
                <Link
                  {...shopLocation(id)}
                  aria-current={id === data.shop.id ? "page" : undefined}
                />
              }
            >
              {name}
            </Button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            className="min-w-48 flex-1 sm:max-w-sm"
            ariaLabel="搜索物品名称"
            placeholder="搜索物品名称或拼音…"
            value={located ? "" : selection.q}
            onValueChange={(q, replace) => onChange({ ...selection, q, item: undefined }, replace)}
          />
          {located && (
            <Button
              variant="outline"
              size="sm"
              aria-label={`清除定位 ${located}`}
              onClick={() => onChange({ ...selection, item: undefined })}
            >
              {located}
              <XIcon aria-hidden="true" data-icon="inline-end" />
            </Button>
          )}
        </div>
        {data.hasPurchase && data.shop.paymentNote && (
          <p className="text-xs text-muted-foreground">{data.shop.paymentNote}</p>
        )}
        {data.recycleKinds.has("ingredients") && (
          <p className="text-xs text-muted-foreground">{dishRecycleRule}</p>
        )}
        <ListResultsSummary total={rows.length} unit="个物品" chips={[]} />
        {rows.length > 0 ? (
          <ShopPriceTable
            data={data}
            rows={rows}
            options={options}
            search={selection}
            onSort={(sort) => onChange({ ...selection, ...sort })}
          />
        ) : (
          <p role="status" className="py-10 text-center text-sm text-muted-foreground">
            {located
              ? `「${located}」在这家商店暂无报价。`
              : data.rows.size > 0
                ? "没有找到匹配的物品。"
                : "这家商店暂无价格资料。"}
          </p>
        )}
        {(data.hasPurchase || data.hasRecycle) && (
          <p className="text-xs text-muted-foreground">
            {data.hasPurchase && "购买报价来自商品配置，实际供应以游戏为准。"}
            {data.hasRecycle && "回收配置金额和星级估价仅供查询，可售资格以游戏为准。"}
          </p>
        )}
      </div>
    </ListPage>
  );
}
