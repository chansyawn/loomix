import { PlusIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { cn } from "@/ui/lib/utils";
import { ColorSpot } from "./color-spot";
import { groupForColors, type DyeGroup, type DyeRecipe, type FlowerDyeing } from "./model";
import { candidateShades } from "./query";
import { recipeTags } from "./selection";

export function ShadeSample({ color }: { color: string }) {
  return (
    <span
      title={color}
      className="aspect-square w-full max-w-6 rounded-full border border-border"
      style={{ backgroundColor: color }}
    />
  );
}

export function ShadeSamples({
  group,
  className,
  detailed = false,
}: {
  group: DyeGroup;
  className?: string;
  detailed?: boolean;
}) {
  if (!group.swatches.length) return <span className="type-caption">{m.no_color_swatches()}</span>;
  const shades = candidateShades(group);
  return (
    <span
      role="img"
      aria-label={
        detailed
          ? shades
              .map(({ color }, index) =>
                m.group_swatch({ name: group.name, index: index + 1, color }),
              )
              .join(m.list_separator())
          : m.color_candidate_count({ count: shades.length })
      }
      className={cn(
        "grid h-6 w-full max-w-44 min-w-0 auto-cols-fr grid-flow-col place-items-center gap-0.5",
        className,
      )}
    >
      {shades.map(({ id, color }) => (
        <ShadeSample key={id} color={color} />
      ))}
    </span>
  );
}

export function GroupName({ group, selectable }: { group: DyeGroup; selectable?: boolean }) {
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1.5 type-name wrap-anywhere hyphens-auto",
        selectable && "self-stretch rounded-xl bg-(--fill) px-2 py-1",
      )}
    >
      <SwatchFace
        shape="group"
        color={group.color}
        scaleOutline
        className="size-6 @max-xs/pair:hidden"
      />
      {group.name}
    </span>
  );
}

export function MatchColor({ data, tag }: { data: FlowerDyeing; tag: string }) {
  const color = groupForColors(data, tag)?.color;
  return (
    <span className="inline-flex min-w-0 items-center gap-1 wrap-anywhere">
      {color && <ColorSpot color={color} className="size-3.5" />}
      {data.colorLabels.get(tag)}
    </span>
  );
}

export function RecipeColors({
  data,
  recipe,
  leadingTag,
}: {
  data: FlowerDyeing;
  recipe: DyeRecipe;
  leadingTag: string;
}) {
  const [first, second] = recipeTags(recipe, leadingTag);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <MatchColor data={data} tag={first} />
      {second && (
        <>
          <PlusIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          <MatchColor data={data} tag={second} />
        </>
      )}
    </span>
  );
}

export function ResultCount({ count }: { count: number }) {
  return (
    <small className="type-caption text-muted-foreground tabular-nums">
      {m.variety_count({ count })}
    </small>
  );
}
