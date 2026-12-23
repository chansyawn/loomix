import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { ColorSpot } from "./color-spot";
import { FlowerRelation } from "./flower-relation";
import type { DyeFlower, DyeGroup, HairDyeingData, DyeRecipe } from "./model";
import { flowersForRarity, recipeKey, recipeName, recipeTags } from "./query";

export function ShadeDots({
  group,
  variant = "preview",
}: {
  group: DyeGroup;
  variant?: "preview" | "summary" | "detail";
}) {
  if (!group.swatches.length) return <span className="type-caption">{m.no_color_swatches()}</span>;
  return (
    <span
      className={
        variant === "detail" ? "flex flex-wrap gap-1" : "flex flex-wrap items-center gap-1.5"
      }
    >
      {group.swatches.map(({ id, color }, index) => (
        <span
          key={id}
          role="img"
          className="flex"
          aria-label={m.swatch_label({ index: index + 1, color })}
          title={color}
        >
          {variant === "detail" ? (
            <SwatchFace shape="color" color={color} scaleOutline className="block size-5" />
          ) : (
            <ColorSpot color={color} className={variant === "summary" ? "size-4" : "size-8"} />
          )}
        </span>
      ))}
    </span>
  );
}

export function CandidateShades({ group, inline }: { group: DyeGroup; inline?: boolean }) {
  return (
    <div className={inline ? "flex flex-wrap items-center gap-2" : "grid shrink-0 gap-2"}>
      {group.swatches.length > 0 && (
        <span className="type-caption text-muted-foreground">
          {m.color_candidate_count({ count: group.swatches.length })}
        </span>
      )}
      <ShadeDots group={group} variant={inline ? "detail" : "preview"} />
    </div>
  );
}

export function ResultCount({ count }: { count: number }) {
  return (
    <small className="type-caption text-muted-foreground tabular-nums">
      {m.variety_count({ count })}
    </small>
  );
}

export function FlowerList({ flowers, detailed }: { flowers: DyeFlower[]; detailed?: boolean }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-2">
      {flowers.map((flower) => (
        <li key={flower.id} className="min-w-0">
          <FlowerRelation flower={flower} detailed={detailed} />
        </li>
      ))}
    </ul>
  );
}

export function MaterialGroup({
  tag,
  flowers,
  heading: Heading = "h4",
  detailed,
  color,
}: {
  tag: string;
  flowers: DyeFlower[];
  heading?: "h4" | "h5";
  detailed?: boolean;
  color?: string;
}) {
  return (
    <div className="min-w-0 only:col-span-full">
      <Heading className="mb-2 flex flex-wrap items-center gap-x-1.5 type-name wrap-anywhere">
        {color && <ColorSpot color={color} className="size-3.5" />}
        {m.dye_match({ color: tag })} <ResultCount count={flowers.length} />
      </Heading>
      <FlowerList flowers={flowers} detailed={detailed} />
    </div>
  );
}

function RecipeMaterials({
  data,
  recipe,
  rarity,
}: {
  data: HairDyeingData;
  recipe: DyeRecipe;
  rarity: number | null;
}) {
  return (
    <section className="flex min-h-40 flex-auto flex-col gap-3 border-t border-dashed pt-3">
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="type-title">{m.available_flowers()}</h3>
        <span className="type-body wrap-anywhere text-muted-foreground">
          {recipeName(data, recipe)}
        </span>
      </div>
      <div
        className="-m-1 grid min-h-0 content-start gap-5 overflow-y-auto p-1"
        key={`${recipeKey(recipe)}:${rarity}`}
      >
        {[...new Set(recipeTags(recipe))].map((tag) => (
          <MaterialGroup
            key={tag}
            tag={data.colorLabels.get(tag)!}
            flowers={flowersForRarity(data.flowersByColor.get(tag) ?? [], rarity)}
            color={data.singleByColor.get(tag)?.group?.color}
            detailed
          />
        ))}
      </div>
    </section>
  );
}

export function RecipeWorkspace({
  data,
  group,
  recipe,
  rarity,
  children,
}: {
  data: HairDyeingData;
  group?: DyeGroup | null;
  recipe?: DyeRecipe | null;
  rarity: number | null;
  children: (showResult: () => void) => ReactNode;
}) {
  return (
    <ToolWorkspace
      title={group?.name ?? m.available_flowers()}
      summary={
        group && (
          <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <span className="grid min-w-0 gap-1">
              <span className="truncate type-name">
                {group.name}
                {recipe && ` · ${recipeName(data, recipe)}`}
              </span>
              <ShadeDots group={group} variant="summary" />
            </span>
            <span className="type-body text-muted-foreground">{m.flower_material()}</span>
          </span>
        )
      }
      result={
        <>
          {group && <CandidateShades group={group} />}
          {recipe?.count ? (
            <RecipeMaterials data={data} recipe={recipe} rarity={rarity} />
          ) : (
            <p className="type-body text-muted-foreground">
              {recipe ? m.need_flowers() : m.dye_no_materials()}
            </p>
          )}
        </>
      }
    >
      {children}
    </ToolWorkspace>
  );
}
