import { getLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { LockKeyholeIcon, MinusIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/display/concept-icon";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import type { FertilizerData } from "./data";
import {
  calculateFertilizer,
  effectUnlockLevel,
  ingredientCount,
  levelOutputCap,
  type IngredientSelection,
} from "@loomix/game/fertilizer";
import { fertilizerEffectLabels } from "./model";

function minutesLabel(minutes: number) {
  if (!minutes) return "—";
  return [
    Math.floor(minutes / 60) ? m.blend_hours({ count: Math.floor(minutes / 60) }) : "",
    minutes % 60 ? m.blend_minutes({ count: minutes % 60 }) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function blendPreview(
  data: FertilizerData,
  level: number,
  selected: readonly IngredientSelection[],
) {
  const { blend, index, icons } = data;
  const result = calculateFertilizer(blend, index, level, selected);
  const output = result?.output;
  const count = ingredientCount(selected);
  const percent = new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: 3,
    style: "percent",
  });
  return {
    count,
    limit: m.fertilizer_ingredient_limit({ count, max: blend.maxIngredients }),
    cap: levelOutputCap(blend, level),
    quantity: output
      ? m.fertilizer_servings({
          count: output.min === output.max ? output.min : `${output.min}–${output.max}`,
        })
      : "—",
    duration: minutesLabel(result?.minutes ?? 0),
    effects: fertilizerEffects.map((effect) => {
      const unlock = effectUnlockLevel(blend, effect);
      const locked = level < unlock;
      const value = locked ? 0 : (result?.effects[effect] ?? 0);
      return {
        effect,
        icon: icons[effect],
        name: fertilizerEffectLabels[effect],
        value,
        locked,
        label: locked ? m.unlocks_at_level({ level: unlock }) : percent.format(value / 100),
      };
    }),
  };
}

type Preview = ReturnType<typeof blendPreview>;

export function BlendSummary({ preview }: { preview: Preview }) {
  return (
    <span
      className="flex min-w-0 flex-1 flex-col gap-1 tabular-nums"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="flex items-baseline gap-2">
        {preview.count ? (
          <>
            <span className="type-name">
              <span className="sr-only">{m.expected_output()} </span>
              {preview.quantity}
            </span>
            <span className="type-caption text-muted-foreground">
              <span className="sr-only">{m.expected_duration()} </span>
              {preview.duration}
            </span>
          </>
        ) : (
          <span className="type-name">{m.fertilizer_preview()}</span>
        )}
        <span className="ms-auto shrink-0 type-name">
          <span className="@max-xs/page:sr-only">{m.selected()} </span>
          {preview.limit}
        </span>
      </span>
      <span className="flex flex-wrap gap-x-3 type-caption text-muted-foreground">
        {preview.effects.map(({ effect, name, icon, label, locked }) => (
          <span className="flex items-center gap-1" key={effect}>
            <ConceptIcon icon={icon} className="size-4" />
            <span className={icon ? "sr-only" : undefined}>{name}</span>
            {locked && <LockKeyholeIcon aria-hidden="true" className="size-3" />}
            <span className={locked ? "sr-only" : undefined}>{label}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

export function BlendPanel({
  data,
  preview,
  selected,
  onChange,
  onClear,
}: {
  data: FertilizerData;
  preview: Preview;
  selected: readonly IngredientSelection[];
  onChange: (item: IngredientSelection) => void;
  onClear: () => void;
}) {
  const { blend, items, icons } = data;
  return (
    <>
      <div
        className="flex shrink-0 flex-col gap-4 tabular-nums"
        aria-live="polite"
        aria-atomic="true"
      >
        <dl className="grid grid-cols-2 gap-3 wrap-anywhere">
          <div>
            <dt className="flex items-center gap-1 type-caption text-muted-foreground">
              <ConceptIcon icon={icons.output} className="size-4" />
              {m.expected_output()}
            </dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="type-section">{preview.quantity}</span>
              {preview.cap !== undefined && (
                <span className="type-caption text-muted-foreground">
                  {m.limit()} {m.fertilizer_servings({ count: preview.cap })}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 type-caption text-muted-foreground">
              <ConceptIcon icon={icons.time} className="size-4" />
              {m.expected_duration()}
            </dt>
            <dd className="mt-1 type-section">{preview.duration}</dd>
          </div>
        </dl>
        <dl className="grid grid-cols-[fit-content(42%)_minmax(0,1fr)_fit-content(35%)] items-center gap-x-2.5 gap-y-2 type-body">
          {preview.effects.map(({ effect, name, icon, label, locked, value }) => (
            <div key={effect} className="col-span-full grid grid-cols-subgrid items-center">
              <dt className="flex items-center gap-1 wrap-anywhere">
                <ConceptIcon icon={icon} /> {name}
              </dt>
              <dd className="col-span-2 grid grid-cols-subgrid items-center">
                <span className="h-2 overflow-hidden rounded-full bg-border" aria-hidden="true">
                  <span
                    className="block size-full origin-left rounded-full bg-link motion-safe:transition-transform"
                    style={{ transform: `scaleX(${value / 100})` }}
                  />
                </span>
                {locked ? (
                  <span className="flex items-center justify-end gap-1 text-end type-caption wrap-anywhere text-muted-foreground">
                    <LockKeyholeIcon className="size-3 shrink-0" aria-hidden="true" />
                    {label}
                  </span>
                ) : (
                  <span className="text-end type-name">{label}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <section
        className="flex min-h-32 flex-auto flex-col gap-2 border-t border-dashed pt-3"
        aria-label={m.fertilizer_ingredients()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h3 className="flex flex-wrap items-baseline gap-x-2 type-title wrap-anywhere">
            {m.fertilizer_ingredients()}
            <span className="type-caption text-muted-foreground tabular-nums">{preview.limit}</span>
          </h3>
          <Button
            iconOnly
            size="sm"
            disabled={!selected.length}
            onClick={onClear}
            aria-label={m.clear_ingredients()}
            title={m.clear_ingredients()}
          >
            <Trash2Icon />
          </Button>
        </div>
        {selected.length ? (
          <ul className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto p-1">
            {selected.map((item) => {
              const source = items.get(item.itemId);
              if (!source) return null;
              const max = blend.maxIngredients - preview.count + item.count;
              const update = (count: number) => onChange({ ...item, count });
              return (
                <li className="flex min-w-0 items-center gap-1.5 py-1" key={item.itemId}>
                  <div className="min-w-0 flex-1">
                    <GameplayRelationItem
                      itemId={source.id}
                      name={source.name}
                      media={source.image}
                      rarity={source.rarity}
                      destination={source.listed ? omnidexEntryLocation(source) : undefined}
                      layout="primary"
                    />
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button
                      iconOnly
                      size="sm"
                      aria-label={m.blend_less({ name: source.name })}
                      onClick={() => update(item.count - 1)}
                    >
                      <MinusIcon />
                    </Button>
                    <IngredientQuantity
                      label={m.blend_quantity({ name: source.name })}
                      count={item.count}
                      max={max}
                      onChange={update}
                    />
                    <Button
                      iconOnly
                      size="sm"
                      aria-label={m.blend_more({ name: source.name })}
                      disabled={item.count >= max}
                      onClick={() => update(item.count + 1)}
                    >
                      <PlusIcon />
                    </Button>
                  </div>
                  <Button
                    iconOnly
                    size="sm"
                    aria-label={m.remove_filter({ label: source.name })}
                    onClick={() => update(0)}
                  >
                    <XIcon className="text-muted-foreground" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-6 text-center type-body text-muted-foreground">
            {m.select_ingredients_hint()}
          </p>
        )}
      </section>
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
      size="sm"
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      className="w-11 shrink-0 text-center"
      value={empty ? "" : count}
      aria-label={label}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => setEmpty(false)}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, "");
        setEmpty(text === "");
        if (text !== "") onChange(Math.min(max, Math.max(1, Number(text))));
      }}
    />
  );
}
