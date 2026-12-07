import { XIcon } from "lucide-react";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { Skeleton } from "@/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import type { PriceData } from "./data";
import {
  priceViews,
  queryPrices,
  resolvePriceSearch,
  switchPriceView,
  type PriceSearch,
} from "./query";
import { PriceTable } from "./table";

const viewLabels = { recycle: "回收", buy: "购买" };

export function PricesPage({
  data,
  search,
  onChange,
}: {
  data?: PriceData;
  search: PriceSearch;
  onChange?: (search: PriceSearch, replace?: boolean) => void;
}) {
  const selection = data ? resolvePriceSearch(data, search) : search;
  const rows = data ? queryPrices(data, selection) : [];
  const located = selection.item !== undefined ? data?.items.get(selection.item) : undefined;
  const view = selection.view;
  const hasLocatedPrice =
    located && data?.[view === "buy" ? "purchase" : "recycle"].has(located.id);
  return (
    <ListPage title="价格查询" loading={!data}>
      <Tabs
        className="max-w-5xl"
        value={view}
        onValueChange={(next) => {
          if (next === "recycle" || next === "buy") onChange?.(switchPriceView(selection, next));
        }}
      >
        <TabsList aria-label="价格查询方式">
          {priceViews.map((key) => (
            <TabsTrigger key={key} value={key} disabled={!data} className="min-w-12">
              {viewLabels[key]}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            className="min-w-48 flex-1 sm:max-w-sm"
            ariaLabel="搜索物品名称"
            placeholder="搜索物品名称或拼音…"
            value={selection.q}
            disabled={!data}
            onValueChange={(q, replace) =>
              onChange?.({ ...selection, q, item: undefined }, replace)
            }
          />
          {located && (
            <Button
              variant="outline"
              size="sm"
              aria-label={`清除定位 ${located.name}`}
              onClick={() => onChange?.({ ...selection, item: undefined })}
            >
              {located.name}
              <XIcon aria-hidden="true" data-icon="inline-end" />
            </Button>
          )}
        </div>
        {priceViews.map((key) => (
          <TabsContent key={key} value={key} className="min-w-0">
            {!data ? (
              <>
                <span role="status" className="sr-only">
                  正在加载价格
                </span>
                <Skeleton className="h-64 w-full" />
              </>
            ) : (
              <>
                <ListResultsSummary total={rows.length} unit="个物品" chips={[]} />
                <PriceTable
                  data={data}
                  rows={rows}
                  search={selection}
                  onSort={(sort) => onChange?.({ ...selection, ...sort })}
                />
                {!rows.length && (
                  <p role="status" className="py-10 text-center text-sm text-muted-foreground">
                    {located && !hasLocatedPrice
                      ? `「${located.name}」在当前页签暂无报价。`
                      : "没有找到匹配的价格。"}
                  </p>
                )}
                <p className="py-2 text-xs text-muted-foreground">
                  {view === "buy"
                    ? "报价来自商品配置，实际供应以游戏为准。"
                    : "配置金额和星级估价仅供查询，可售资格以游戏为准。"}
                </p>
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </ListPage>
  );
}
