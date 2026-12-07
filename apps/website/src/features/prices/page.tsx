import { XIcon } from "lucide-react";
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
    <article className="mx-auto max-w-5xl min-w-0 pt-2 pb-8" aria-busy={!data}>
      <Tabs
        value={view}
        onValueChange={(next) => {
          if (next === "recycle" || next === "buy") onChange?.(switchPriceView(selection, next));
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">价格查询</h1>
          <TabsList aria-label="价格查询方式">
            {priceViews.map((key) => (
              <TabsTrigger key={key} value={key} disabled={!data} className="min-w-12">
                {viewLabels[key]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            className="w-full max-w-xl"
            ariaLabel="搜索物品名称或拼音"
            placeholder="搜索物品名称或拼音"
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
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-xs text-muted-foreground">
                  <span role="status">{rows.length.toLocaleString("zh-CN")} 个物品</span>
                  <span>
                    {view === "buy"
                      ? "报价来自商品配置，实际供应以游戏为准。"
                      : "配置金额和星级估价仅供查询，可售资格以游戏为准。"}
                  </span>
                </div>
              </>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </article>
  );
}
