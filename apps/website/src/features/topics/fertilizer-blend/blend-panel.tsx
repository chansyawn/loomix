import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { LockKeyholeIcon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import { QualityThumbnail } from "@/features/omnidex/quality";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { loadFertilizerBlendTopic } from "./data";
import {
  calculateFertilizerBlend,
  fertilizerEffectLabels,
  levelOutputCap,
  levelUnlockedEffects,
  selectableLevels,
  type IngredientSelection,
} from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;
const formatPercent = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 });
// 等级选项的小字注释：有新解锁的效果就写解锁，否则写产出上限。
function levelNote(blend: Topic["blend"], level: number) {
  const unlocked = levelUnlockedEffects(blend, level);
  if (unlocked.length)
    return `解锁${unlocked.map((effect) => fertilizerEffectLabels[effect]).join("、")}`;
  const cap = levelOutputCap(blend, level);
  return cap === undefined ? "" : `产出上限 ${cap} 份`;
}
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
  count,
  onLevelChange,
  onChange,
  onClear,
}: {
  data: Topic;
  selected: readonly IngredientSelection[];
  level: number;
  count: number;
  onLevelChange: (level: number) => void;
  onChange: (item: IngredientSelection) => void;
  onClear: () => void;
}) {
  const { blend, index, items, icons } = data;
  const result = calculateFertilizerBlend(blend, index, level, selected);
  const outputCap = levelOutputCap(blend, level);
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:max-h-(--blend-height)">
      <section
        className="shrink-0 rounded-3xl bg-card p-4 max-lg:order-2"
        aria-labelledby="fertilizer-preview"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="fertilizer-preview" className="text-lg font-semibold">
            肥料效果预览
          </h2>
          <div className="flex max-w-full min-w-0 items-center gap-2">
            <span className="shrink-0 text-sm text-muted-foreground" id="fertilizer-farming-level">
              种植能力
            </span>
            <Select
              value={level}
              onValueChange={(next) => {
                if (next !== null) onLevelChange(next);
              }}
            >
              <SelectTrigger aria-labelledby="fertilizer-farming-level">
                <SelectValue>{level} 级</SelectValue>
              </SelectTrigger>
              <SelectContent className="w-max min-w-(--anchor-width)">
                <SelectGroup>
                  {selectableLevels(blend).map((entry) => (
                    <SelectItem value={entry} key={entry}>
                      <span className="flex w-full items-baseline justify-between gap-4">
                        <span>{entry} 级</span>
                        <span className="text-xs text-muted-foreground">
                          {levelNote(blend, entry)}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-3">
          {level < blend.unlockLevels.vigor ? (
            <p className="flex items-center gap-2 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
              <LockKeyholeIcon className="size-4" />
              种植能力达到 {blend.unlockLevels.vigor} 级后解锁肥料配比
            </p>
          ) : (
            <dl className="grid grid-cols-3 gap-2">
              {fertilizerEffects.map((effect) => {
                const value = result?.effects[effect] ?? 0;
                const locked = level < blend.unlockLevels[effect];
                return (
                  <div
                    className="flex flex-col items-center gap-1 rounded-2xl bg-muted/60 px-2 py-3 text-center"
                    key={effect}
                  >
                    <dt className="flex items-center gap-1 text-sm">
                      <ConceptIcon icon={icons[effect]} />
                      {fertilizerEffectLabels[effect]}
                    </dt>
                    <dd className="text-2xl font-semibold tabular-nums">
                      {formatPercent.format(value)}
                      <span className="ml-0.5 text-sm font-normal text-muted-foreground">%</span>
                    </dd>
                    <div
                      aria-hidden="true"
                      className="h-2 w-full overflow-hidden rounded-full bg-background"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] ${locked ? "bg-muted-foreground/50" : "bg-primary"}`}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                    {locked && (
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <LockKeyholeIcon className="size-3" />
                        {blend.unlockLevels[effect]} 级解锁
                      </p>
                    )}
                  </div>
                );
              })}
            </dl>
          )}
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-muted/60 p-3">
              <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                <ConceptIcon icon={icons.output} />
                预计产出
              </dt>
              <dd className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-xl font-semibold tabular-nums">
                  {result?.output
                    ? `${result.output.min === result.output.max ? result.output.min : `${result.output.min}–${result.output.max}`} 份`
                    : "—"}
                </span>
                {outputCap !== undefined && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    上限 {outputCap} 份
                  </span>
                )}
              </dd>
            </div>
            <div className="rounded-2xl bg-muted/60 p-3">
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
      <section
        className="flex min-h-0 flex-col rounded-3xl bg-card p-4 max-lg:order-1"
        aria-labelledby="fertilizer-ingredients"
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <h2 className="text-lg font-semibold" id="fertilizer-ingredients">
            配肥原料
            <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
              {count} / {blend.maxIngredients} 件
            </span>
          </h2>
          <Button variant="ghost" size="sm" disabled={!selected.length} onClick={onClear}>
            <Trash2Icon />
            清空原料
          </Button>
        </div>
        {selected.length ? (
          <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto max-lg:max-h-[min(24rem,60dvh)]">
            {selected.map((item) => {
              const source = items.get(item.itemId);
              if (!source) return null;
              return (
                <li
                  className="flex min-w-0 items-center gap-2 rounded-2xl bg-muted/60 p-2"
                  key={item.itemId}
                >
                  <QualityThumbnail quality={source.rank} className="size-11">
                    <ResourceImage
                      image={source.image}
                      alt=""
                      variant="thumbnail"
                      className="size-9"
                    />
                  </QualityThumbnail>
                  {source.listed ? (
                    <Link
                      className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                      to="/catalog/$id"
                      params={{ id: String(source.id) }}
                    >
                      {source.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {source.name}
                    </span>
                  )}
                  <Button
                    size="icon-sm"
                    variant="secondary"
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
                    variant="secondary"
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
          <p className="rounded-2xl bg-muted/60 px-4 py-8 text-center text-sm text-muted-foreground">
            从左侧选择原料开始配肥。
          </p>
        )}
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
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      className="w-14 shrink-0 text-center"
      value={empty ? "" : count}
      aria-label={label}
      onBlur={() => setEmpty(false)}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, "");
        setEmpty(text === "");
        if (text !== "") onChange(Math.min(max, Math.max(1, Number(text))));
      }}
    />
  );
}
