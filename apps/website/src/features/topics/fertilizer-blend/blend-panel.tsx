import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { LockKeyholeIcon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import type { loadFertilizerBlendTopic } from "./data";
import {
  calculateFertilizerBlend,
  fertilizerEffectLabels,
  type IngredientSelection,
} from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;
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

export function BlendPanel({
  data,
  selected,
  level,
  displayLevel,
  count,
  onChange,
  onClear,
}: {
  data: Topic;
  selected: readonly IngredientSelection[];
  level: number;
  displayLevel: number;
  count: number;
  onChange: (item: IngredientSelection) => void;
  onClear: () => void;
}) {
  const { blend, index, items, icons } = data;
  const result = calculateFertilizerBlend(blend, index, level, selected);
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4">
      <section className="rounded-2xl border bg-card p-4" aria-labelledby="fertilizer-ingredients">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold" id="fertilizer-ingredients">
            配肥原料
          </h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {count} / {blend.maxIngredients} 件
          </span>
        </div>
        {selected.length ? (
          <ul className="divide-y border-y">
            {selected.map((item) => {
              const source = items.get(item.itemId);
              if (!source) return null;
              return (
                <li className="flex min-w-0 flex-wrap items-center gap-2 py-2" key={item.itemId}>
                  <ResourceImage
                    image={source.image}
                    alt=""
                    variant="thumbnail"
                    className="size-9 shrink-0 rounded-lg bg-muted"
                  />
                  {source.listed ? (
                    <Link
                      className="min-w-24 flex-1 text-sm font-medium hover:underline"
                      to="/catalog/$id"
                      params={{ id: String(source.id) }}
                    >
                      {source.name}
                    </Link>
                  ) : (
                    <span className="min-w-24 flex-1 text-sm font-medium">{source.name}</span>
                  )}
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={`减少${source.name}`}
                    onClick={() => onChange({ ...item, count: item.count - 1 })}
                  >
                    <MinusIcon />
                  </Button>
                  <IngredientQuantity
                    label={`${source.name}投料份数`}
                    count={item.count}
                    max={blend.maxIngredients - count + item.count}
                    onChange={(next) => onChange({ ...item, count: next })}
                  />
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={`增加${source.name}`}
                    disabled={count >= blend.maxIngredients}
                    onClick={() => onChange({ ...item, count: item.count + 1 })}
                  >
                    <PlusIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`移除${source.name}`}
                    onClick={() => onChange({ ...item, count: 0 })}
                  >
                    <Trash2Icon />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-4 text-sm text-muted-foreground">从左侧选择原料开始配肥。</p>
        )}
        {selected.length > 0 && (
          <Button variant="ghost" className="mt-2" onClick={onClear}>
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
            <dl className="mb-4 grid grid-cols-3 gap-2">
              {fertilizerEffects.map((effect) => {
                const value = result?.effects[effect] ?? 0;
                const locked = displayLevel < blend.unlockLevels[effect];
                return (
                  <div className="rounded-xl bg-muted/50 p-3 text-center" key={effect}>
                    <dt className="flex items-center justify-center gap-1 text-sm">
                      <ConceptIcon icon={icons[effect]} />
                      {fertilizerEffectLabels[effect]}
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums">
                      {formatPercent.format(value)}%
                    </dd>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={`h-full rounded-full ${locked ? "bg-muted-foreground" : "bg-primary"}`}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                    {locked && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {blend.unlockLevels[effect]} 级解锁
                      </p>
                    )}
                  </div>
                );
              })}
            </dl>
          )}
          <dl className="grid grid-cols-2 gap-2 border-t pt-3">
            <div>
              <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                <ConceptIcon icon={icons.output} />
                预计产出
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {result?.output
                  ? `${result.output.min === result.output.max ? result.output.min : `${result.output.min}–${result.output.max}`} 份`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                <ConceptIcon icon={icons.time} />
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
