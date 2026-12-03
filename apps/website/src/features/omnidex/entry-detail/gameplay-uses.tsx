import type { ReactNode } from "react";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  gameplayUseSectionId,
  gameplayUseLabels,
  visibleGameplayUseCategories,
  type GameplayUse,
  type GameplayUseCategory,
} from "./gameplay-uses-model";

export function gameplayUseSections(
  uses: Record<GameplayUseCategory, GameplayUse[]>,
  vignetteError: ReactNode,
): DetailSection[] {
  const categories = visibleGameplayUseCategories(uses);
  const sections: DetailSection[] = categories.map((category) => {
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
  if (vignetteError)
    sections.push({
      id: gameplayUseSectionId("vignette"),
      title: gameplayUseLabels.vignette,
      content: vignetteError,
    });
  return sections;
}
