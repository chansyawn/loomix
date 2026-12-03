import type { Vignettes } from "@loomix/schema/vignettes";
import { findVignetteUses } from "../../vignettes/requirement-matching.ts";
import { catalogEntryLocation } from "../entry-links.ts";
import type { CatalogEntryRow } from "../data/catalog.ts";
import type { CatalogDetailData } from "./data.ts";

const vignetteLocation = (id: number) => ({
  to: "/vignettes/$id" as const,
  params: { id: String(id) },
});

export type GameplayUse = {
  key: number;
  name: string;
  image: string | null;
  destination: ReturnType<typeof catalogEntryLocation> | ReturnType<typeof vignetteLocation>;
};

export const gameplayUseLabels = {
  crafting: "制作用途",
  cooking: "烹饪用途",
  vignette: "小栖地用途",
};
export type GameplayUseCategory = keyof typeof gameplayUseLabels;
export const gameplayUsesSectionId = "gameplay-uses";

export function gameplayUseSectionId(category: GameplayUseCategory) {
  return `${gameplayUsesSectionId}-${category}`;
}

function catalogUse(entry: Pick<CatalogEntryRow, "id" | "name" | "image">): GameplayUse {
  return {
    key: entry.id,
    name: entry.name,
    image: entry.image,
    destination: catalogEntryLocation(entry),
  };
}

export function catalogGameplayUses(data: CatalogDetailData, id: number) {
  return {
    crafting: (data.view.furnitureUsesByMaterialId.get(id) ?? []).map(({ furniture }) =>
      catalogUse(furniture),
    ),
    cooking: (data.ingredients.dishesByItemId.get(id) ?? []).map(({ dish }) => catalogUse(dish)),
  };
}

export function vignetteGameplayUses(
  data: CatalogDetailData,
  item: Extract<CatalogEntryRow["record"], { kind: string }>,
  { templates }: Vignettes,
): GameplayUse[] {
  return findVignetteUses(templates, item, data.index.tagIndex).map(({ template }) => ({
    key: template.id,
    name: template.name.zh,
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
