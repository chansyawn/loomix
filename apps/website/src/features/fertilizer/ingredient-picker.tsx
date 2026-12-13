import { m } from "@/paraglide/messages.js";
import { cn } from "cn";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useId, useRef, useState } from "react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import { RarityThumbnail, rarityNames } from "@/features/omnidex/rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import { MissingPrice, Money } from "@/features/shops/price-values";
import { SearchInput } from "@/ui/components/search-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { Tabs, TabsList, TabsTrigger } from "@/ui/components/tabs";
import type { loadFertilizerData } from "./data";
import {
  fertilizerEffectLabels,
  ingredientSorts,
  listIngredients,
  type IngredientFilter,
  type IngredientSelection,
  type IngredientSort,
} from "./model";

type FertilizerData = Awaited<ReturnType<typeof loadFertilizerData>>;
type Source = FertilizerData["items"] extends Map<number, infer T> ? T : never;

const gap = 8;
const minTileWidth = 240;
const tileHeight = 56;

export function IngredientPicker({
  data,
  selected,
  full,
  onToggle,
}: {
  data: FertilizerData;
  selected: readonly IngredientSelection[];
  full: boolean;
  onToggle: (itemId: number) => void;
}) {
  const { items, icons } = data;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<IngredientFilter>("all");
  const [sort, setSort] = useState<IngredientSort>("default");
  const results = listIngredients([...items.values()], { filter, sort, query });
  const counts = new Map(selected.map(({ itemId, count }) => [itemId, count]));
  return (
    <section
      className="flex min-h-0 min-w-0 flex-col gap-3 rounded-2xl bg-card p-4 @max-[56rem]/page:h-[min(36rem,70dvh)] @max-[56rem]/page:min-h-80"
      aria-labelledby="fertilizer-picker"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold" id="fertilizer-picker">
          {m.choose_ingredient()}
        </h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {m.variety_count({ count: results.length })}
        </span>
      </div>
      <SearchInput
        placeholder={m.fertilizer_ingredient_search()}
        ariaLabel={m.search_blend_ingredient()}
        value={query}
        onValueChange={setQuery}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={filter}
          onValueChange={(next) => setFilter(next as IngredientFilter)}
          aria-label={m.ingredient_type()}
        >
          <TabsList>
            <TabsTrigger value="all">{m.scope_all()}</TabsTrigger>
            {fertilizerEffects.map((effect) => (
              <TabsTrigger value={effect} key={effect}>
                <ConceptIcon icon={icons[effect]} />
                {fertilizerEffectLabels[effect]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Select
          value={sort}
          onValueChange={(next) => {
            if (next !== null) setSort(next);
          }}
        >
          <SelectTrigger aria-label={m.ingredient_sort()}>
            <SelectValue>{ingredientSorts.find(({ value }) => value === sort)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ingredientSorts.map(({ value, label }) => (
                <SelectItem value={value} key={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {results.length ? (
        <IngredientGrid
          // 切换筛选、排序或搜索后回到列表顶部。
          key={`${filter}|${sort}|${query}`}
          results={results}
          icons={icons}
          counts={counts}
          full={full}
          onToggle={onToggle}
        />
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {m.no_matching_ingredient()}
        </p>
      )}
    </section>
  );
}

function IngredientGrid({
  results,
  icons,
  counts,
  full,
  onToggle,
}: {
  results: readonly Source[];
  icons: FertilizerData["icons"];
  counts: ReadonlyMap<number, number>;
  full: boolean;
  onToggle: (itemId: number) => void;
}) {
  "use no memo";
  // Virtual 实例是可变对象，每次渲染都需重新读取其可见范围。
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const columns = Math.max(1, Math.floor((width + gap) / (minTileWidth + gap)));
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: Math.ceil(results.length / columns),
    getScrollElement: () => scroller.current,
    estimateSize: () => tileHeight,
    gap,
    overscan: 4,
  });
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto rounded-2xl">
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {width > 0 &&
          virtualizer.getVirtualItems().map((row) => (
            <div
              key={row.key}
              data-index={row.index}
              className="absolute inset-x-0 top-0 grid gap-2"
              style={{
                transform: `translateY(${row.start}px)`,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              }}
            >
              {results.slice(row.index * columns, (row.index + 1) * columns).map((source) => (
                <IngredientTile
                  key={source.id}
                  source={source}
                  icons={icons}
                  count={counts.get(source.id)}
                  disabled={full && !counts.has(source.id)}
                  onToggle={onToggle}
                />
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}

function IngredientTile({
  source,
  icons,
  count,
  disabled,
  onToggle,
}: {
  source: Source;
  icons: FertilizerData["icons"];
  count: number | undefined;
  disabled: boolean;
  onToggle: (itemId: number) => void;
}) {
  const detailsId = useId();
  const { effects } = source;
  const active = fertilizerEffects.filter((effect) => effects[effect] > 0);
  return (
    <button
      type="button"
      className={cn(
        "relative flex min-w-0 items-center gap-2.5 rounded-2xl bg-muted/60 pr-3 pl-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
        count && "bg-muted inset-ring-2 inset-ring-primary/60",
      )}
      style={{ height: tileHeight }}
      disabled={disabled}
      aria-pressed={count !== undefined}
      aria-label={m.with_detail({ label: source.name, detail: rarityNames[source.rarity]() })}
      aria-describedby={`${detailsId}-effects ${detailsId}-price`}
      onClick={() => onToggle(source.id)}
    >
      <RarityThumbnail rarity={source.rarity} className="relative size-10 p-0.75">
        <ResourceImage image={source.image} alt="" variant="thumbnail" className="size-full" />
      </RarityThumbnail>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{source.name}</span>
          <span
            id={`${detailsId}-price`}
            className="inline-flex shrink-0 items-center text-xs text-muted-foreground tabular-nums"
          >
            {source.currency && source.sellAmount !== null ? (
              <>
                <span className="sr-only">{m.base_sell_price()}</span>
                <Money amount={source.sellAmount} currency={source.currency} />
              </>
            ) : (
              <MissingPrice label={m.no_fixed_sell_price()} />
            )}
          </span>
        </span>
        <span
          id={`${detailsId}-effects`}
          className="flex flex-wrap items-center gap-x-2.5 text-xs tabular-nums"
        >
          {active.length ? (
            active.map((effect) => (
              <span className="inline-flex items-center whitespace-nowrap" key={effect}>
                <ConceptIcon icon={icons[effect]} className="size-4" />
                <span className={icons[effect] ? "sr-only" : undefined}>
                  {fertilizerEffectLabels[effect]}{" "}
                </span>
                +{effects[effect]}
              </span>
            ))
          ) : (
            <span className="text-muted-foreground">{m.no_fertilizer_points()}</span>
          )}
        </span>
      </span>
    </button>
  );
}
