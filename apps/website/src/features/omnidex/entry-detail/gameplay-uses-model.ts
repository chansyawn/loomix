import { m } from "@/paraglide/messages.js";
import type { Vignettes } from "@loomix/schema/vignettes";
import { findVignetteUses } from "../../vignettes/requirement-matching";
import { omnidexEntryLocation } from "../entry-location";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";

const vignetteLocation = (id: number) => ({
  to: "/vignettes/$id" as const,
  params: { id: String(id) },
});

export type GameplayUse = {
  key: number;
  name: string;
  image: string | null;
  destination: ReturnType<typeof omnidexEntryLocation> | ReturnType<typeof vignetteLocation>;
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

function omnidexUse(entry: Pick<OmnidexEntryRow, "id" | "name" | "image">): GameplayUse {
  return {
    key: entry.id,
    name: entry.name,
    image: entry.image,
    destination: omnidexEntryLocation(entry),
  };
}

export function omnidexGameplayUses(data: OmnidexDetailData, id: number) {
  return {
    crafting: (data.view.furnitureUsesByMaterialId.get(id) ?? []).map(({ furniture }) =>
      omnidexUse(furniture),
    ),
    cooking: (data.ingredients.dishesByItemId.get(id) ?? []).map(({ dish }) => omnidexUse(dish)),
  };
}

export function vignetteGameplayUses(
  data: OmnidexDetailData,
  item: Extract<OmnidexEntryRow["record"], { kind: string }>,
  { templates }: Vignettes,
): GameplayUse[] {
  return findVignetteUses(templates, item, data.index.tagIndex).map(({ template }) => ({
    key: template.id,
    name: template.name,
    image: data.index.image(template.illustration),
    destination: vignetteLocation(template.id),
  }));
}

export function visibleGameplayUseCategories(
  uses: Record<GameplayUseCategory, readonly GameplayUse[]>,
) {
  const order: GameplayUseCategory[] = ["crafting", "cooking", "vignette"];
  return order.filter((category) => uses[category].length > 0);
}
