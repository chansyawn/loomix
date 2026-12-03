import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  gameplayUseSectionId,
  gameplayUseLabels,
  visibleGameplayUseCategories,
  type GameplayUse,
  type GameplayUseCategory,
} from "@loomix/schema/website-views/omnidex/entry-detail/gameplay-uses-model";

export function gameplayUseSections(
  uses: Record<GameplayUseCategory, GameplayUse[]>,
): DetailSection[] {
  const categories = visibleGameplayUseCategories(uses);
  return categories.map((category) => {
    const entries = uses[category];
    return {
      id: gameplayUseSectionId(category),
      title: gameplayUseLabels[category],
      count: entries.length,
      previewGrid: {
        rows: 4,
        items: entries.map(({ key, name, image, destination }) => (
          <li key={key} className="min-w-0">
            <GameplayRelationItem
              name={name}
              media={image}
              thumbnailSize={category === "vignette" ? "wide" : "default"}
              destination={destination}
            />
          </li>
        )),
      },
    };
  });
}
