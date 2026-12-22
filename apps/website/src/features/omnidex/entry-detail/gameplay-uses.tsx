import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import {
  gameplayUseSectionId,
  gameplayUseLabels,
  visibleGameplayUseCategories,
  type GameplayUse,
  type GameplayUseCategory,
} from "./gameplay-uses-model";

export function gameplayUseSections(
  uses: Record<GameplayUseCategory, GameplayUse[]>,
): DetailSection[] {
  const categories = visibleGameplayUseCategories(uses);
  return categories.map((category) => {
    const entries = uses[category];
    return {
      id: gameplayUseSectionId(category),
      title: gameplayUseLabels[category],
      layout: category === "vignette" ? "wideUses" : "uses",
      relations: entries.map(({ key, name, image, ...item }) => ({
        key,
        name,
        content: (
          <GameplayRelationItem
            {...item}
            name={name}
            media={image}
            thumbnailSize={category === "vignette" ? "wide" : "default"}
          />
        ),
      })),
    };
  });
}
