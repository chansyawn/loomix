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
      relations: entries.map(({ image, ...entry }) => ({
        ...entry,
        media: image,
        thumbnailSize: category === "vignette" ? "wide" : "default",
      })),
    };
  });
}
