import type { ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { FlowerRelation } from "./flower-relation";
import type { DyeFlower, DyeGroup, DyeingTopic, DyeRecipe } from "./model";
import { flowerChoices } from "./query";

export function CandidateShades({ group }: { group: DyeGroup }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{group.swatches.length} 个候选色调</span>
      <div className="flex flex-wrap gap-1">
        {group.swatches.map((swatch, index) => (
          <span
            key={swatch.id}
            role="img"
            aria-label={`色调 ${index + 1}，${swatch.color}`}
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

export function MaterialGroup({ tag, flowers }: { tag: string; flowers: DyeFlower[] }) {
  return (
    <div className="min-w-0 only:col-span-full">
      <h4 className="mb-2 border-b pb-2 font-semibold">
        {tag}匹配{" "}
        <small className="text-xs font-normal text-muted-foreground">{flowers.length} 种</small>
      </h4>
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
  title,
  instruction,
  heading: Heading,
  children,
}: {
  title: string;
  instruction: string;
  heading: "h3" | "h4";
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="mt-3 rounded-lg border bg-card p-3 @lg/dyeing:p-5">
      <div className="flex items-baseline gap-3">
        <Heading className="font-semibold">{title}</Heading>
        <span className="text-xs text-muted-foreground">{instruction}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 @lg/dyeing:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] @lg/dyeing:gap-4">
        {children}
      </div>
    </section>
  );
}

export function RecipeMaterials({
  data,
  recipe,
  quality,
}: {
  data: DyeingTopic;
  recipe: DyeRecipe;
  quality: number | null;
}) {
  const tags =
    recipe.kind === "single" ? [recipe.tag] : [...new Set([recipe.first, recipe.second])];
  const instruction =
    recipe.kind === "single" ? "任选一种" : tags.length === 1 ? "任选两种不同花材" : "两组各选一种";
  return (
    <MaterialPanel title="可用花材" instruction={instruction} heading="h3">
      {tags.map((tag) => (
        <MaterialGroup key={tag} tag={tag} flowers={flowerChoices(data, tag, quality)} />
      ))}
    </MaterialPanel>
  );
}
