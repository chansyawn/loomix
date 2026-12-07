import type { DetailField, DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { collectionMembers } from "../detail-relations";
import { ResourceImage } from "@/features/resources/resource-image";
import type { DressUpPageDetail } from "./detail";
import { HairDyeingPalette, hairDyeingSectionId } from "./hair-dyeing-palette";
import type { ResourceState } from "@/features/resources/use-resource";
import type { HairDyeingRegion } from "./hair-dyeing";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { AppearanceUnlockCards } from "./appearance-unlock-cards";
import { appearanceUnlockCardsAnchor } from "../entry-location";
import type { CardPriceIndex } from "../entry-detail/card-price-data";

export function dressUpDetailPresentation(
  detail: DressUpPageDetail,
  hairDyeing?: ResourceState<HairDyeingRegion[]>,
  prices?: CardPriceIndex,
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
  } else if (detail.kind === "appearance" && detail.record.unlockCards.length) {
    sections.push({
      id: appearanceUnlockCardsAnchor,
      title: "外观解锁卡",
      content: <AppearanceUnlockCards appearance={detail.record} prices={prices} />,
    });
  }
  if (hairDyeing && (hairDyeing.status !== "ready" || hairDyeing.value.length > 0))
    sections.push({
      id: hairDyeingSectionId,
      title: "染发",
      content: <HairDyeingPalette state={hairDyeing} />,
    });
  return {
    image: <ResourceImage image={record.image} name={record.name} eager />,
    fields,
    classification:
      detail.kind === "item" || detail.kind === "appearance" ? detail.record.category : null,
    sections,
  };
}
