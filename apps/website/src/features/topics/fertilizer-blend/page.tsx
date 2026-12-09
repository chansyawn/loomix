import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Clock3Icon, LockKeyholeIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { QualityBadge, qualityNames } from "@/features/omnidex/quality";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { Skeleton } from "@/ui/components/skeleton";
import type { loadFertilizerBlendTopic } from "./data";
import {
  calculateFertilizerBlend,
  fertilizerEffectLabels,
  ingredientCount,
  selectInitialIngredient,
  setIngredientCount,
  type FertilizerBlendSearch,
  type IngredientSelection,
} from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;
const increment = 16;
const formatPercent = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });
const minutesLabel = (minutes: number) =>
  minutes
    ? [
        Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} 小时` : "",
        minutes % 60 ? `${minutes % 60} 分钟` : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "—";

export function FertilizerBlendPage({
  data,
  search = {},
}: {
  data?: Topic;
  search?: FertilizerBlendSearch;
}) {
  return (
    <article className="pt-2 pb-8" aria-busy={!data}>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">配肥计算器</h1>
      {data ? (
        <Calculator
          data={data}
          search={search}
          key={`${search.itemId ?? ""}:${search.rank ?? ""}`}
        />
      ) : (
        <Skeleton className="h-52 w-full" />
      )}
    </article>
  );
}

function Calculator({ data, search }: { data: Topic; search: FertilizerBlendSearch }) {
  const { blend, index, items } = data;
  const initial = selectInitialIngredient(index, search);
  const [selected, setSelected] = useState<IngredientSelection[]>(initial ? [initial] : []);
  const [level, setLevel] = useState(blend.unlockLevels.maturity);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(increment);
  const count = ingredientCount(selected);
  const result = calculateFertilizerBlend(blend, index, level, selected);
  const displayLevel = blend.levels.find((entry) => entry.level === level)?.displayLevel ?? level;
  const results = [...items.values()].filter(({ name }) => name.includes(query.trim()));
  const changeCount = (item: IngredientSelection) =>
    setSelected((current) => setIngredientCount(current, item, blend.maxIngredients));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span id="fertilizer-farming-level">种植能力</span>
        <Select
          value={level}
          onValueChange={(next) => {
            if (next !== null) setLevel(next);
          }}
        >
          <SelectTrigger aria-labelledby="fertilizer-farming-level">
            <SelectValue>
              {level > displayLevel ? `${displayLevel} 级（档位 ${level}）` : `${displayLevel} 级`}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {blend.levels.map(({ level, displayLevel }) => (
              <SelectItem value={level} key={level}>
                {level > displayLevel
                  ? `${displayLevel} 级（档位 ${level}）`
                  : `${displayLevel} 级`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {(search.itemId !== undefined || search.rank !== undefined) && !initial && (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          这份原料或品质无法带入，请重新选择。
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section
          className="min-w-0 rounded-2xl border bg-card p-4"
          aria-labelledby="fertilizer-ingredients"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold" id="fertilizer-ingredients">
              配肥原料
            </h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {count} / {blend.maxIngredients} 件
            </span>
          </div>
          {selected.length > 0 && (
            <ul className="mb-3 divide-y border-y">
              {selected.map((item) => {
                const source = items.get(item.itemId);
                if (!source) return null;
                return (
                  <li
                    className="flex min-w-0 flex-wrap items-center gap-2 py-2"
                    key={`${item.itemId}:${item.rank}`}
                  >
                    <ResourceImage
                      image={source.image}
                      alt=""
                      variant="thumbnail"
                      className="size-9 shrink-0 rounded-lg bg-muted"
                    />
                    <div className="min-w-24 flex-1">
                      {source.listed ? (
                        <Link
                          className="text-sm font-medium hover:underline"
                          to="/catalog/$id"
                          params={{ id: String(source.id) }}
                        >
                          {source.name}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">{source.name}</span>
                      )}
                    </div>
                    <QualityBadge quality={item.rank} />
                    <IngredientQuantity
                      label={`${source.name}投料份数`}
                      count={item.count}
                      max={blend.maxIngredients - count + item.count}
                      onChange={(count) => changeCount({ ...item, count })}
                    />
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`移除${source.name}`}
                      onClick={() => changeCount({ ...item, count: 0 })}
                    >
                      <Trash2Icon />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          <Input
            type="search"
            placeholder="搜索原料名称"
            aria-label="搜索原料"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisible(increment);
            }}
          />
          {results.length ? (
            <ul className="mt-2 grid max-h-36 grid-cols-1 gap-1 overflow-y-auto overscroll-contain sm:max-h-72 sm:grid-cols-2">
              {results.slice(0, visible).flatMap(
                (source) =>
                  index.ingredients.get(source.id)?.variants.map(({ rank }) => {
                    const existing = selected.find(
                      (entry) => entry.itemId === source.id && entry.rank === rank,
                    );
                    return (
                      <li className="min-w-0" key={`${source.id}:${rank}`}>
                        <Button
                          variant="ghost"
                          className="h-auto w-full justify-start"
                          disabled={count >= blend.maxIngredients}
                          aria-label={`加入${qualityNames[rank]}${source.name}`}
                          onClick={() =>
                            changeCount({
                              itemId: source.id,
                              rank,
                              count: (existing?.count ?? 0) + 1,
                            })
                          }
                        >
                          <ResourceImage
                            image={source.image}
                            alt=""
                            variant="thumbnail"
                            className="size-8 shrink-0 rounded-lg bg-muted"
                          />
                          <span className="min-w-0 flex-1 truncate text-left">{source.name}</span>
                          <PlusIcon aria-hidden="true" />
                        </Button>
                      </li>
                    );
                  }) ?? [],
              )}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">没有找到匹配的原料。</p>
          )}
          {visible < results.length && (
            <Button
              variant="ghost"
              className="mt-2"
              onClick={() => setVisible((value) => value + increment)}
            >
              显示更多原料
            </Button>
          )}
          {selected.length > 0 && (
            <Button variant="ghost" className="mt-2" onClick={() => setSelected([])}>
              清空原料
            </Button>
          )}
        </section>
        <section className="rounded-2xl border bg-card p-4" aria-labelledby="fertilizer-preview">
          <h2 id="fertilizer-preview" className="mb-4 text-lg font-semibold">
            肥料效果预览
          </h2>
          <div aria-live="polite" aria-atomic="true">
            {displayLevel < blend.unlockLevels.vigor ? (
              <p className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                <LockKeyholeIcon className="size-4" />
                种植能力达到 {blend.unlockLevels.vigor} 级后解锁肥料配比
              </p>
            ) : (
              <dl className="mb-4 space-y-3">
                {fertilizerEffects.map((effect) => {
                  const value = result?.effects[effect] ?? 0;
                  const locked = displayLevel < blend.unlockLevels[effect];
                  return (
                    <div key={effect}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <dt>
                          {fertilizerEffectLabels[effect]}
                          {locked && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              {blend.unlockLevels[effect]} 级解锁
                            </span>
                          )}
                        </dt>
                        <dd className="font-medium tabular-nums">{formatPercent.format(value)}%</dd>
                      </div>
                      <div
                        aria-hidden="true"
                        className="h-1.5 overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className={`h-full rounded-full ${locked ? "bg-muted-foreground" : "bg-primary"}`}
                          style={{ width: `${value}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </dl>
            )}
            <dl className="grid grid-cols-2 gap-2 border-t pt-3">
              <div>
                <dt className="text-sm text-muted-foreground">预计产出</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">
                  {result?.output
                    ? `${result.output.min === result.output.max ? result.output.min : `${result.output.min}–${result.output.max}`} 份`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock3Icon className="size-3.5" />
                  预计耗时
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">
                  {minutesLabel(result?.minutes ?? 0)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}

function IngredientQuantity({
  label,
  count,
  max,
  onChange,
}: {
  label: string;
  count: number;
  max: number;
  onChange: (count: number) => void;
}) {
  const [empty, setEmpty] = useState(false);
  return (
    <Input
      type="number"
      inputMode="numeric"
      className="w-16"
      min={1}
      max={max}
      value={empty ? "" : count}
      aria-label={label}
      onBlur={() => setEmpty(false)}
      onChange={(event) => {
        const value = event.target.valueAsNumber;
        setEmpty(Number.isNaN(value));
        if (Number.isFinite(value)) onChange(Math.max(1, value));
      }}
    />
  );
}
