import { m } from "@/paraglide/messages.js";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useId } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/display/concept-icon";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { MissingPrice, Money } from "@/features/shops/price-values";
import { PickerEmpty } from "@/features/wiki-pages/page-states";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { SearchInput } from "@/features/name-search/search-input";
import { useScrollGeometry } from "@/features/wiki-pages/list-page/use-scroll-geometry";
import { SortControl } from "@/features/wiki-pages/list-page/sort-control";
import { ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import type { FertilizerData } from "./data";
import { fertilizerEffectLabels, ingredientSort, listIngredients } from "./model";
import type { IngredientSelection } from "@loomix/game/fertilizer";

type Source = FertilizerData["items"] extends Map<number, infer T> ? T : never;

const ingredientsId = "fertilizer-ingredients";
const gap = 4;
const minTileWidth = 264;
const tileHeight = 64;
const initialTileCount = 36;

export function IngredientPicker({
  data,
  selected,
  full,
  onChange,
}: {
  data: FertilizerData;
  selected: readonly IngredientSelection[];
  full: boolean;
  onChange: (item: IngredientSelection) => void;
}) {
  const { items, icons } = data;
  const [query, setQuery] = useReadingState("keyword", "", ingredientsId);
  const [filter, setFilter] = useReadingState("ingredientFilter", "", ingredientsId);
  const [sort, setSort] = useReadingState("sort", "original", ingredientsId);
  // 原料筛选和排序在页面内切换，同一条浏览记录下的不同结果需要各自的滚动位置。
  const scrollId = `${ingredientsId}-${encodeURIComponent(JSON.stringify([filter, sort, query]))}`;
  const { rows: results } = listIngredients([...items.values()], { filter, sort, query });
  const counts = new Map(selected.map(({ itemId, count }) => [itemId, count]));
  return (
    <section
      data-scroll-restoration-id={scrollId}
      className="@container/toolbar -m-1 flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-1 pb-1 [@media(min-height:32rem)]:scroll-pt-24"
      aria-label={m.choose_ingredient()}
    >
      <div className="top-0 z-10 -mx-1 flex shrink-0 flex-col gap-2 bg-background journal-paper px-1 pt-1 pb-2 outline outline-background [@media(min-height:32rem)]:sticky">
        <div className="flex items-center gap-2">
          <SearchInput
            className="flex-1"
            placeholder={m.fertilizer_ingredient_search()}
            ariaLabel={m.search_blend_ingredient()}
            value={query}
            onValueChange={setQuery}
          />
          <SortControl
            label={m.ingredient_sort()}
            value={sort}
            options={ingredientSort.options()}
            onChange={setSort}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <ListChoiceToggle
            label={m.ingredient_type()}
            allLabel={m.scope_all()}
            options={fertilizerEffects.map((value) => ({
              value,
              label: fertilizerEffectLabels[value],
            }))}
            value={filter}
            onChange={(value) =>
              setFilter(fertilizerEffects.find((effect) => effect === value) ?? "")
            }
          />
          <span className="shrink-0 type-caption text-muted-foreground tabular-nums" role="status">
            {m.variety_count({ count: results.length })}
          </span>
        </div>
      </div>
      {results.length ? (
        <IngredientGrid
          key={scrollId}
          scrollId={scrollId}
          results={results}
          icons={icons}
          counts={counts}
          full={full}
          onChange={onChange}
        />
      ) : (
        <PickerEmpty
          message={m.no_matching_ingredient()}
          onClear={() => {
            setQuery("");
            setFilter("");
          }}
        />
      )}
    </section>
  );
}

function IngredientGrid({
  scrollId,
  results,
  icons,
  counts,
  full,
  onChange,
}: {
  scrollId: string;
  results: readonly Source[];
  icons: FertilizerData["icons"];
  counts: ReadonlyMap<number, number>;
  full: boolean;
  onChange: (item: IngredientSelection) => void;
}) {
  "use no memo";
  // Virtual 实例是可变对象，每次渲染都需重新读取其可见范围。
  const { container, geometry } = useScrollGeometry<HTMLDivElement>();
  const { width = 0, scrollMargin = 0 } = geometry ?? {};
  const restore = useElementScrollRestoration({ id: scrollId });
  const columns = Math.max(1, Math.floor((width + gap) / (minTileWidth + gap)));
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: Math.ceil(results.length / columns),
    getScrollElement: () => geometry?.scrollElement ?? null,
    enabled: geometry !== null,
    scrollMargin,
    initialOffset: restore?.scrollY ?? 0,
    estimateSize: () => tileHeight,
    gap,
    overscan: 4,
  });
  const rows = virtualizer.getVirtualItems();
  const first = width ? rows[0] : undefined;
  const start = first ? first.index * columns : 0;
  const count = first ? rows.length * columns : initialTileCount;
  return (
    <div
      ref={container}
      className="grid shrink-0 content-start"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${minTileWidth}px), 1fr))`,
        gap,
        height: first ? virtualizer.getTotalSize() : undefined,
        paddingTop: first && first.start - scrollMargin,
      }}
    >
      {results.slice(start, start + count).map((source) => (
        <IngredientTile
          key={source.id}
          source={source}
          icons={icons}
          count={counts.get(source.id) ?? 0}
          disabled={full}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

function IngredientTile({
  source,
  icons,
  count,
  disabled,
  onChange,
}: {
  source: Source;
  icons: FertilizerData["icons"];
  count: number;
  disabled: boolean;
  onChange: (item: IngredientSelection) => void;
}) {
  const detailsId = useId();
  const { effects } = source;
  const active = fertilizerEffects.filter((effect) => effects[effect] > 0);
  return (
    <OverflowTooltip>
      <button
        type="button"
        className="control-row flex min-w-0 items-center gap-2 rounded-2xl px-2 text-left focus-visible:control-focus-inset disabled:cursor-not-allowed disabled:not-data-highlighted:opacity-50 motion-safe:transition-colors"
        style={{ height: tileHeight }}
        disabled={disabled}
        data-highlighted={count > 0 || undefined}
        aria-label={m.with_detail({
          label: m.blend_more({ name: source.name }),
          detail: rarityNames[source.rarity](),
        })}
        aria-describedby={detailsId}
        onClick={() => onChange({ itemId: source.id, count: count + 1 })}
      >
        <span className="relative shrink-0">
          <ItemSticker item={source} />
          {count > 0 && (
            <span className="absolute -inset-e-1 -bottom-1 min-w-5 rounded-full bg-primary px-1 text-center type-caption text-primary-foreground tabular-nums">
              {count}
            </span>
          )}
        </span>
        <span
          id={detailsId}
          className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1"
        >
          <span className="sr-only">
            {m.selected()} {count}
          </span>
          <span className="type-name">
            <OverflowText>{source.name}</OverflowText>
          </span>
          <span className="row-span-2 inline-flex items-center type-caption text-muted-foreground tabular-nums">
            {source.currency && source.sellAmount !== null ? (
              <>
                <span className="sr-only">{m.base_sell_price()}</span>
                <Money amount={source.sellAmount} currency={source.currency} />
              </>
            ) : (
              <MissingPrice label={m.no_fixed_sell_price()} />
            )}
          </span>
          <span className="flex min-w-0 items-center gap-1 type-caption text-muted-foreground tabular-nums">
            {active.length ? (
              active.map((effect) => (
                <span
                  className="inline-flex min-w-0 items-center gap-0.5 whitespace-nowrap"
                  key={effect}
                >
                  <ConceptIcon icon={icons[effect]} className="size-4" />
                  <span className={active.length > 1 && icons[effect] ? "sr-only" : "min-w-0"}>
                    <OverflowText lines={1}>{fertilizerEffectLabels[effect]}</OverflowText>
                  </span>
                  +{effects[effect]}
                </span>
              ))
            ) : (
              <OverflowText lines={1}>{m.no_fertilizer_points()}</OverflowText>
            )}
          </span>
        </span>
        <PlusIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </button>
    </OverflowTooltip>
  );
}
