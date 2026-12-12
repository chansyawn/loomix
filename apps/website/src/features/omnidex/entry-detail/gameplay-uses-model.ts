import { m } from "@/paraglide/messages.js";
import type { Vignettes } from "@loomix/schema/vignettes";
import { findVignetteUses } from "../../vignettes/requirement-matching";
import { catalogEntryLocation } from "../entry-location";
import type { CatalogEntryRow } from "../data/catalog";
import type { CatalogDetailData } from "./data";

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
