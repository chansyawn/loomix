import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { LockKeyholeIcon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import type { ConceptImage } from "@/features/omnidex/data/concept-images";
import { RarityThumbnail } from "@/features/omnidex/rarity";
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
import type { loadFertilizerData } from "./data";
import {
  calculateFertilizer,
  effectUnlockLevel,
  fertilizerEffectLabels,
  levelOutputCap,
  levelUnlockedEffects,
  type IngredientSelection,
} from "./model";

type FertilizerData = Awaited<ReturnType<typeof loadFertilizerData>>;
const formatPercent = () => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 3 });
const effectArc = "M 14.56 61 A 34 34 0 1 1 73.44 61";

// 等级选项的小字注释：有新解锁的效果就写解锁，否则写产出上限。
function levelNote(blend: FertilizerData["blend"], level: number) {
  const unlocked = levelUnlockedEffects(blend, level);
  if (unlocked.length)
    return m.blend_unlock({
      effects: unlocked.map((effect) => fertilizerEffectLabels[effect]).join(m.list_separator()),
    });
  const cap = levelOutputCap(blend, level);
  return cap === undefined ? "" : m.blend_cap({ count: cap });
}
const minutesLabel = (minutes: number) =>
  minutes
    ? [
        Math.floor(minutes / 60) ? m.blend_hours({ count: Math.floor(minutes / 60) }) : "",
        minutes % 60 ? m.blend_minutes({ count: minutes % 60 }) : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "—";

export function BlendPanel({
  data,
  selected,
  level,
  levels,
  count,
  onLevelChange,
  onChange,
  onClear,
}: {
  data: FertilizerData;
  selected: readonly IngredientSelection[];
  level: number;
  levels: readonly number[];
  count: number;
  onLevelChange: (level: number) => void;
  onChange: (item: IngredientSelection) => void;
  onClear: () => void;
}) {
  const { blend, index, items, icons } = data;
  const result = calculateFertilizer(blend, index, level, selected);
  const outputCap = levelOutputCap(blend, level);
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:max-h-(--blend-height) lg:[reading-flow:flex-visual]">
      <section
        className="flex min-h-0 flex-col rounded-3xl bg-card p-4"
        aria-labelledby="fertilizer-ingredients"
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <h2 className="text-lg font-semibold" id="fertilizer-ingredients">
            {m.fertilizer_ingredients()}
            <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">
              {m.fertilizer_ingredient_limit({ count, max: blend.maxIngredients })}
            </span>
          </h2>
          <Button variant="ghost" size="sm" disabled={!selected.length} onClick={onClear}>
            <Trash2Icon />
            {m.clear_ingredients()}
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
                  <RarityThumbnail rarity={source.rarity} className="size-11">
                    <ResourceImage
                      image={source.image}
                      alt=""
                      variant="thumbnail"
                      className="size-9"
                    />
                  </RarityThumbnail>
                  {source.listed ? (
                    <Link
                      className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                      to="/omnidex/$id"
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
                    aria-label={m.blend_less({ name: source.name })}
                    onClick={() => onChange({ ...item, count: item.count - 1 })}
                  >
                    <MinusIcon />
                  </Button>
                  <IngredientQuantity
                    label={m.blend_quantity({ name: source.name })}
                    count={item.count}
                    max={blend.maxIngredients - count + item.count}
                    onChange={(next) => onChange({ ...item, count: next })}
                  />
                  <Button
                    size="icon-sm"
                    variant="secondary"
                    aria-label={m.blend_more({ name: source.name })}
                    disabled={count >= blend.maxIngredients}
                    onClick={() => onChange({ ...item, count: item.count + 1 })}
                  >
                    <PlusIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={m.remove_filter({ label: source.name })}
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
            {m.select_ingredients_hint()}
          </p>
        )}
      </section>
      <section
        className="shrink-0 rounded-3xl bg-card p-4 lg:order-first"
        aria-labelledby="fertilizer-preview"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="fertilizer-preview" className="text-lg font-semibold">
            {m.fertilizer_preview()}
          </h2>
          <div className="flex max-w-full min-w-0 items-center gap-2">
            <span className="shrink-0 text-sm text-muted-foreground" id="fertilizer-farming-level">
              {m.farming_skill()}
            </span>
            <Select
              value={level}
              onValueChange={(next) => {
                if (next !== null) onLevelChange(next);
              }}
            >
              <SelectTrigger aria-labelledby="fertilizer-farming-level">
                <SelectValue>{m.number_level({ level })}</SelectValue>
              </SelectTrigger>
              <SelectContent className="w-max min-w-(--anchor-width)">
                <SelectGroup>
                  {levels.map((entry) => (
                    <SelectItem value={entry} key={entry}>
                      <span className="flex w-full items-baseline justify-between gap-4">
                        <span>{m.number_level({ level: entry })}</span>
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
        <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-x-4 text-center">
            <div>
              <dt className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                <ConceptIcon icon={icons.output} />
                {m.expected_output()}
              </dt>
              <dd className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2">
                <span className="text-xl font-semibold tabular-nums">
                  {result?.output
                    ? m.fertilizer_servings({
                        count:
                          result.output.min === result.output.max
                            ? result.output.min
                            : `${result.output.min}–${result.output.max}`,
                      })
                    : "—"}
                </span>
                {outputCap !== undefined && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {m.limit()} {m.fertilizer_servings({ count: outputCap })}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="flex items-center justify-center gap-1 text-sm text-muted-foreground">
                <ConceptIcon icon={icons.time} />
                {m.expected_duration()}
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {minutesLabel(result?.minutes ?? 0)}
              </dd>
            </div>
          </dl>
          <dl className="grid grid-cols-3 gap-2 border-t pt-4">
            {fertilizerEffects.map((effect) => {
              const unlockLevel = effectUnlockLevel(blend, effect);
              return (
                <EffectGauge
                  key={effect}
                  label={fertilizerEffectLabels[effect]}
                  icon={icons[effect]}
                  value={result?.effects[effect] ?? 0}
                  unlockLevel={level < unlockLevel ? unlockLevel : undefined}
                />
              );
            })}
          </dl>
        </div>
      </section>
    </div>
  );
}

function EffectGauge({
  label,
  icon,
  value,
  unlockLevel,
}: {
  label: string;
  icon: ConceptImage | null;
  value: number;
  unlockLevel?: number;
}) {
  return (
    <div className="min-w-0 text-center">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="mt-1">
        <div className="relative mx-auto w-full max-w-24" aria-hidden="true">
          <svg
            viewBox="0 0 88 70"
            fill="none"
            strokeWidth={9}
            strokeLinecap="round"
            className="h-auto w-full"
          >
            <path d={effectArc} className="stroke-border" />
            {unlockLevel === undefined && (
              <path
                d={effectArc}
                pathLength={100}
                strokeDasharray="100 100"
                strokeDashoffset={100 - value}
                opacity={value === 0 ? 0 : 1}
                className="stroke-ring motion-safe:transition-[stroke-dashoffset]"
              />
            )}
          </svg>
          <ConceptIcon
            icon={icon}
            className={cn(
              "absolute top-[63%] left-1/2 size-7 -translate-1/2",
              unlockLevel !== undefined && "opacity-50",
            )}
          />
        </div>
        {unlockLevel === undefined ? (
          <div className="text-xl/tight font-semibold tabular-nums">
            {formatPercent().format(value)}
            <span className="ml-0.5 text-xs font-normal text-muted-foreground">%</span>
          </div>
        ) : (
          <p className="flex min-h-6 items-center justify-center gap-1 text-xs text-muted-foreground">
            <LockKeyholeIcon className="size-3 shrink-0" aria-hidden="true" />
            {m.unlocks_at_level({ level: unlockLevel })}
          </p>
        )}
      </dd>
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
