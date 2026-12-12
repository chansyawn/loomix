import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/omnidex-detail-presentation";
import { collectionMembers } from "@/features/omnidex/detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { ClothingPageDetail } from "./detail";
import { HairDyeingPalette, hairDyeingSectionId } from "./hair-dyeing-palette";
import type { HairDyeingRegion } from "./hair-dyeing";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexCardsSection } from "@/features/omnidex/cards/detail-section";
import { hasCompleteCardFace } from "@/features/omnidex/cards/data";
import type { CardDetailsIndex } from "@/features/omnidex/entry-detail/card-data";

export function clothingDetailPresentation(
  detail: ClothingPageDetail,
  hairDyeing?: HairDyeingRegion[],
  cards?: CardDetailsIndex,
): OmnidexDetailPresentation {
  const { record } = detail;
  const fields: DetailField[] = [];
  const sections: DetailSection[] = [];
  if (detail.kind === "set") {
    const members = collectionMembers("clothing", detail.items);
    fields.push(...members.fields);
    sections.push(...members.sections);
  } else if (detail.kind === "neighborOutfit") {
    fields.push(
      textField(m.outfit_slot(), detail.slotName),
      textField(m.body_types(), detail.modelSizes),
    );
  } else if (detail.kind === "appearance") {
    const unlockCards = detail.record.unlockCards.filter(({ face }) => hasCompleteCardFace(face));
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
    image: <ResourceImage image={record.image} alt={record.name} eager />,
    fields,
    sections,
  };
}
