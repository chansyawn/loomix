import type { CatalogDetailDocument } from "@loomix/schema/website-views/documents";
import type { EntryOverview } from "@loomix/schema/website-views/omnidex/entry-detail/entry-overview";
import { CatalogTitleMetadata, overviewFieldGroups } from "./overview-fields";
import type { CatalogEntryDetail } from "@loomix/schema/website-views/omnidex/entry-detail/catalog-entry-detail";
import { catalogDetailImageAspect } from "@loomix/schema/website-views/omnidex/category";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { textField } from "@/features/wiki-pages/detail-page/field-model";
import { dressUpDetailPresentation } from "../dress-up/detail-presentation";
import type { HairDyeingRegion } from "@loomix/schema/website-views/omnidex/dress-up/hair-dyeing";
import { creaturesDetailPresentation } from "../creatures/detail-presentation";
import { dishesDetailPresentation } from "../dishes/detail-presentation";
import { furnitureDetailPresentation } from "../furniture/detail-presentation";
import { miscellaneousDetailPresentation } from "../miscellaneous/detail-presentation";
import { utilityUseSections } from "../miscellaneous/utility-uses-presentation";
import { plantsDetailPresentation } from "../plants/detail-presentation";
import type { CatalogDetailPresentation } from "./catalog-detail-presentation";
import { catalogEntryNavigation } from "./detail-navigation";
import { gameplayUseSections } from "./gameplay-uses";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
} from "./item-relation-presentation";
import { useOmnidexOrigin } from "../navigation";
import { QualityMarker } from "@/features/omnidex/quality";
import { PurchasePrices } from "../purchase-prices";
import { FlowerDyeingResults } from "@/features/tools/hair-dyeing/flower-dyeing-results";

export function CatalogEntryPage({
  record,
  model,
  overview,
  owner,
  quotes,
  uses,
  relations,
  hairDyeing,
}: CatalogDetailDocument) {
  const origin = useOmnidexOrigin();
  const { gifts, islets, vignettes, flowerDyeing, utilityDyeing } = relations ?? {};
  const useSections =
    uses && gameplayUseSections({ ...uses, vignette: vignettes?.placements ?? [] });
  const presentation = catalogDetailPresentation(model, overview.detailTags, hairDyeing);
  const { image, classification, sections } = presentation;
  const detailSections = [...sections];
  if (model.category === "miscellaneous")
    detailSections.push(...utilityUseSections(model.payments, utilityDyeing));
  const { basicFields, encounterFields } = isletRelationFields(islets);
  const { acquisitionHints } = record.record;
  const acquisitionLabel =
    "memberKind" in record.record
      ? record.record.memberKind === "furniture"
        ? "套组获取提示"
        : "套装获取提示"
      : "获取方式";
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields: [
      ...outfitOwnerFields(owner),
      ...basicFields,
      ...(model.category === "creatures" && model.detail.kind === "item"
        ? relatedVignetteFields(vignettes)
        : []),
      {
        ...textField(acquisitionLabel, acquisitionHints?.join("\n")),
        fullWidth: true,
      },
      {
        kind: "content",
        label: "购买价格",
        value: quotes?.length ? <PurchasePrices shops={quotes} /> : null,
        anchor: "purchase-offers",
        fullWidth: true,
      },
    ],
    encounterFields,
    giftPreferences: giftPreferenceGroup(gifts),
  });
  if (useSections) detailSections.push(...useSections);
  const dyeingContent = flowerDyeing ? (
    <>
      <p className="mb-3 text-xs text-muted-foreground">染发匹配色 · {flowerDyeing.tag}</p>
      <FlowerDyeingResults heading="h3" flowerName={record.name} results={flowerDyeing.results} />
    </>
  ) : null;
  if (dyeingContent)
    detailSections.push({ id: "flower-dyeing", title: "用于染发", content: dyeingContent });
  return (
    <DetailPage
      image={image}
      imageAspect={catalogDetailImageAspect(record.record)}
      title={record.name}
      titleLeading={record.quality !== null && <QualityMarker quality={record.quality} />}
      titleMetadata={
        <CatalogTitleMetadata
          row={record}
          classification={
            "kind" in record.record && record.record.kind === "utilityItem"
              ? "道具"
              : classification
          }
        />
      }
      description={
        record.description && (
          <p className="text-sm/7 whitespace-pre-line text-muted-foreground">
            {record.description}
          </p>
        )
      }
      fieldGroups={groups}
      sections={detailSections}
      relatedNavigation={catalogEntryNavigation(model.navigation, origin)}
    />
  );
}

function catalogDetailPresentation(
  model: CatalogEntryDetail,
  tags: EntryOverview["detailTags"],
  hairDyeing: HairDyeingRegion[] | undefined,
): CatalogDetailPresentation {
  switch (model.category) {
    case "furniture":
      return furnitureDetailPresentation(model.detail, tags);
    case "dressUp":
      return dressUpDetailPresentation(model.detail, hairDyeing);
    case "creatures":
      return creaturesDetailPresentation(model.detail);
    case "plants":
      return plantsDetailPresentation(model.detail, tags.origin);
    case "dishes":
      return dishesDetailPresentation(model.detail, tags.origin);
    case "miscellaneous":
      return miscellaneousDetailPresentation(model.detail);
  }
}
