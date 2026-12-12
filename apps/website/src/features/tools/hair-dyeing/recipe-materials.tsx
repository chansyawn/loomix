import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { SwatchFace } from "@/features/omnidex/dress-up/swatch-face";
import { cn } from "@/ui/lib/utils";
import { FlowerRelation } from "./flower-relation";
import type { DyeFlower, DyeGroup, HairDyeingData, DyeRecipe } from "./model";
import { flowersForQuality } from "./query";

export function CandidateShades({ group }: { group: DyeGroup }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">
        {m.color_candidate_count({ count: group.swatches.length })}
      </span>
      <div className="flex flex-wrap gap-1">
        {group.swatches.map((swatch, index) => (
          <span
            key={swatch.id}
            role="img"
            aria-label={m.swatch_label({ index: index + 1, color: swatch.color })}
            title={swatch.color}
          >
            <SwatchFace shape="color" color={swatch.color} scaleOutline className="block size-5" />
          </span>
        ))}
      </div>
    </div>
  );
}

export function FlowerList({ children }: { children: ReactNode }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-3 gap-y-2 @lg/dyeing:grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))]">
      {children}
    </ul>
  );
}

export function ResultCount({ count }: { count: number }) {
  return (
    <small className="text-xs font-normal text-muted-foreground">
      {m.variety_count({ count })}
    </small>
  );
}

export function MaterialGroup({
  tag,
  flowers,
  heading: Heading = "h4",
}: {
  tag: string;
  flowers: DyeFlower[];
  heading?: "h4" | "h5";
}) {
  return (
    <div className="min-w-0 only:col-span-full">
      <Heading className="mb-2 text-sm font-semibold">
        {tag}
        {m.match()} <ResultCount count={flowers.length} />
      </Heading>
      <FlowerList>
        {flowers.map((flower) => (
          <li key={flower.id}>
            <FlowerRelation flower={flower} />
          </li>
        ))}
      </FlowerList>
    </div>
  );
}

export function MaterialPanel({
  label,
  children,
  inset = "default",
}: {
  label: string;
  children: ReactNode;
  inset?: "default" | "flush";
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-5 rounded-2xl bg-card py-4 @lg/dyeing:py-5",
        inset === "default" && "px-4 @lg/dyeing:px-5",
      )}
    >
      {children}
    </section>
  );
}

export function RecipeMaterials({
  data,
  recipe,
  quality,
}: {
  data: HairDyeingData;
  recipe: DyeRecipe;
  quality: number | null;
}) {
  const tags =
    recipe.kind === "single" ? [recipe.tag] : [...new Set([recipe.first, recipe.second])];
  return (
    <MaterialPanel label={m.available_flowers()}>
      {tags.map((tag) => (
        <MaterialGroup
          key={tag}
          tag={data.colorLabels.get(tag)!}
          flowers={flowersForQuality(data.flowersByColor.get(tag) ?? [], quality)}
        />
      ))}
    </MaterialPanel>
  );
}
