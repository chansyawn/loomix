import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { collectionMembers } from "@/features/omnidex/entry-detail/relation-fields";
import { guidePages } from "@/features/handbook/guide-pages";
import type { ClothingPageDetail } from "./detail";
import { HairDyeingPalette, hairDyeingSectionId } from "./hair-dyeing-palette";
import type { HairDyeingRegion } from "./hair-dyeing";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexCardsSection } from "@/features/omnidex/cards/detail-section";
import type { CardDetailsIndex } from "@/features/omnidex/entry-detail/card-data";

export function clothingDetailPresentation(
  detail: ClothingPageDetail,
  hairDyeing?: HairDyeingRegion[],
  cards?: CardDetailsIndex,
): OmnidexDetailPresentation {
  if (detail.kind === "set") return collectionMembers("clothing", detail.items);
  const fields: DetailField[] = [];
  const sections: DetailSection[] = [];
  if (detail.kind === "neighborOutfit") {
    fields.push(
      textField(m.outfit_slot(), detail.slotName),
      textField(m.body_types(), detail.modelSizes),
    );
  } else if (detail.kind === "appearance") {
    const unlockCards = detail.record.unlockCards;
    if (unlockCards.length)
      sections.push(omnidexCardsSection("appearanceUnlockCard", unlockCards, cards));
  }
  if (hairDyeing?.length)
    sections.push({
      id: hairDyeingSectionId,
      title: m.hair_dyeing(),
      content: <HairDyeingPalette regions={hairDyeing} />,
    });
  return {
    classification: detail.kind === "appearance" ? m.appearance() : undefined,
    guides:
      detail.kind === "neighborOutfit"
        ? [guidePages.neighborClothing, ...(detail.modelSizes ? [guidePages.sizes] : [])]
        : undefined,
    fields,
    sections,
  };
}
