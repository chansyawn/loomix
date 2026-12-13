import { textLinkClass } from "@/features/entry-relations/links";
import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "@/features/omnidex/concept-icon";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { FertilizerIcons, projectFertilizerItem } from "@/features/fertilizer/data";
import {
  fertilizerEffectDescriptions,
  fertilizerEffectLabels,
  type Ingredient,
} from "@/features/fertilizer/model";

export function fertilizerDetailFields(
  data?: ReturnType<typeof projectFertilizerItem>,
): DetailField[] {
  if (!data) return [];
  const { ingredient, product, icons } = data;
  const fields: DetailField[] = [];
  if (ingredient && icons)
    fields.push({
      kind: "content",
      label: m.fertilizer_use(),
      anchor: "fertilizer",
      width: "wide",
      value: <IngredientUses ingredient={ingredient} icons={icons} />,
    });
  if (product)
    fields.push({
      kind: "text",
      label: m.fertilizer_effects(),
      anchor: "fertilizer-effect",
      width: "wide",
      value: fertilizerEffectDescriptions[product.effect](),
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
      <Link to="/fertilizer" search={{ itemId: ingredient.itemId }} className={textLinkClass}>
        {m.fertilize_with_item()}
      </Link>
    </div>
  );
}
