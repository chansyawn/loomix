import { m } from "@/paraglide/messages.js";
import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { collectionMembers } from "../detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { DressUpPageDetail } from "./detail";
import { HairDyeingPalette, hairDyeingSectionId } from "./hair-dyeing-palette";
import type { HairDyeingRegion } from "./hair-dyeing";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { catalogCardsSection } from "../cards/detail-section";
import { hasCompleteCardFace } from "../cards/data";
import type { CardDetailsIndex } from "../entry-detail/card-data";

export function dressUpDetailPresentation(
  detail: DressUpPageDetail,
  hairDyeing?: HairDyeingRegion[],
  cards?: CardDetailsIndex,
): CatalogDetailPresentation {
  const { record } = detail;
  const fields: DetailField[] = [];
  const sections: DetailSection[] = [];
  if (detail.kind === "set") {
    const members = collectionMembers("dressUp", detail.items);
    fields.push(...members.fields);
    sections.push(...members.sections);
  } else if (detail.kind === "neighborOutfit") {
    fields.push(textField("部位", detail.slotName), textField("可用体型", detail.modelSizes));
  } else if (detail.kind === "appearance") {
    const unlockCards = detail.record.unlockCards.filter(({ face }) => hasCompleteCardFace(face));
    if (unlockCards.length)
      sections.push(catalogCardsSection("appearanceUnlockCard", unlockCards, cards));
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
    classification:
      detail.kind === "item" || detail.kind === "appearance" ? detail.record.category : null,
    sections,
  };
}
