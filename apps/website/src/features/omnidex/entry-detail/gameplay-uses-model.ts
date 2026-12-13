import type { EntrySummary } from "../data/entry";
import { m } from "@/paraglide/messages.js";
import type { Vignettes } from "@loomix/schema/vignettes";
import { findVignetteUses } from "@/features/vignettes/requirement-matching";
import {
  dishRecipeAnchor,
  furnitureRecipesAnchor,
  gameplayAnchor,
  omnidexEntryLocation,
  vignetteRequirementsAnchor,
} from "../entry-location";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";

export type GameplayUse = {
  key: number;
  name: string;
  image: string | null;
  rarity?: number | null;
  destination: (
    | ReturnType<typeof omnidexEntryLocation>
    | { to: "/vignettes/$id"; params: { id: string } }
  ) & { hash: string };
  quantity?: number;
};

export const gameplayUseLabels = {
  get crafting() {
    return m.crafting_uses();
  },
  get cooking() {
    return m.cooking_uses();
  },
  get vignette() {
    return m.vignette_uses();
  },
};
export type GameplayUseCategory = keyof typeof gameplayUseLabels;
export const gameplayUsesSectionId = "gameplay-uses";

export function gameplayUseSectionId(category: GameplayUseCategory) {
  return `${gameplayUsesSectionId}-${category}`;
}

function omnidexUse(entry: EntrySummary, hash: string, quantity?: number): GameplayUse {
  return {
    key: entry.id,
    name: entry.name,
    image: entry.image,
    rarity: entry.rarity,
    destination: { ...omnidexEntryLocation(entry), hash },
    quantity,
  };
}

export function omnidexGameplayUses(data: OmnidexDetailData, id: number) {
  return {
    crafting: (data.view.furnitureUsesByMaterialId.get(id) ?? []).map(({ furniture, recipes }) => {
      const first = recipes[0];
      return omnidexUse(
        furniture,
        recipes.length === 1 ? gameplayAnchor("recipe", first.id) : furnitureRecipesAnchor,
        recipes.every(({ quantity }) => quantity === first.quantity) ? first.quantity : undefined,
      );
    }),
    cooking: (data.ingredients.dishesByItemId.get(id) ?? []).map(({ dish, positions }) =>
      omnidexUse(
        dish,
        positions.length === 1 ? gameplayAnchor("slot", positions[0]) : dishRecipeAnchor,
      ),
    ),
  };
}

export function vignetteGameplayUses(
  data: OmnidexDetailData,
  item: Extract<OmnidexEntryRow["record"], { kind: string }>,
  { templates }: Vignettes,
): GameplayUse[] {
  return findVignetteUses(templates, item, data.index.tagIndex).map(({ template, conditions }) => {
    const { role, position } = conditions[0];
    return {
      key: template.id,
      name: template.name,
      image: data.index.image(template.illustration),
      destination: {
        to: "/vignettes/$id",
        params: { id: String(template.id) },
        hash:
          conditions.length === 1
            ? gameplayAnchor(role === "support" ? "vignette-support" : "requirement", position)
            : vignetteRequirementsAnchor,
      },
    };
  });
}

export function visibleGameplayUseCategories(
  uses: Record<GameplayUseCategory, readonly GameplayUse[]>,
) {
  const order: GameplayUseCategory[] = ["crafting", "cooking", "vignette"];
  return order.filter((category) => uses[category].length > 0);
}
