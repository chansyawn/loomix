import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { guidePages } from "@/features/handbook/guide-pages";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { ConceptIcon } from "../display/concept-icon";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import type { FertilizerIcons, projectFertilizerItem } from "@/features/fertilizer/data";
import { fertilizerSearchFor } from "@/features/fertilizer/search";
import {
  fertilizerEffectDescriptions,
  fertilizerEffectLabels,
  type Ingredient,
} from "@/features/fertilizer/model";

export function fertilizerDetailFields(data?: ReturnType<typeof projectFertilizerItem>) {
  const { ingredient, product, icons } = data ?? {};
  const effects: DetailField[] = [];
  const uses: DetailField[] = [];
  if (product)
    effects.push({
      kind: "text",
      label: m.fertilizer_effects(),
      anchor: "fertilizer-effect",
      wide: true,
      value: fertilizerEffectDescriptions[product.effect](),
    });
  if (ingredient && icons)
    uses.push({
      kind: "content",
      label: m.fertilizer_use(),
      anchor: "fertilizer",
      value: <IngredientUses ingredient={ingredient} icons={icons} />,
    });
  const guides = product
    ? [guidePages.fertilizerEffects, guidePages.applyingFertilizer]
    : undefined;
  return { effects, uses, guides };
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
        to="/fertilizer"
        search={fertilizerSearchFor([{ itemId: ingredient.itemId, count: 1 }])}
        className="inline-link"
      >
        {m.fertilize_with_item()}
      </Link>
    </div>
  );
}
