import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { ResourceState } from "@/features/resources/use-resource";
import type { FertilizerIcons, readFertilizerItem } from "@/features/topics/fertilizer-blend/data";
import { fertilizerEffectLabels, type Ingredient } from "@/features/topics/fertilizer-blend/model";

export function fertilizerBlendFields(
  state?: ResourceState<Awaited<ReturnType<typeof readFertilizerItem>>>,
): DetailField[] {
  if (state?.status === "error")
    return [{ kind: "hint", label: "配肥", value: "配肥资料暂时无法加载", retry: state.retry }];
  if (state?.status !== "ready") return [];
  const { ingredient, product, icons } = state.value;
  const fields: DetailField[] = [];
  if (ingredient && icons)
    fields.push({
      kind: "content",
      label: "配肥用途",
      anchor: "fertilizer-blend",
      fullWidth: true,
      value: <IngredientUses ingredient={ingredient} icons={icons} />,
    });
  if (product)
    fields.push({
      kind: "text",
      label: "施肥效果",
      anchor: "fertilizer-effect",
      value: product.description,
    });
  return fields;
}

function IngredientUses({ ingredient, icons }: { ingredient: Ingredient; icons: FertilizerIcons }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1">
      {fertilizerEffects
        .filter((effect) => ingredient.effects[effect] > 0)
        .map((effect) => (
          <span className="inline-flex items-center gap-1 tabular-nums" key={effect}>
            <ConceptIcon icon={icons[effect]} />
            {fertilizerEffectLabels[effect]} +{ingredient.effects[effect]}
          </span>
        ))}
      <Link
        to="/fertilizer-blend"
        search={{ itemId: ingredient.itemId }}
        className="inline-flex items-center gap-0.5 text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
      >
        用此物品配肥
        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
