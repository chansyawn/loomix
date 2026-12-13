import { m } from "@/paraglide/messages.js";
import type { EntryOverview } from "./entry-overview";
import { OmnidexTitleMetadata, overviewFieldGroups } from "./overview-fields";
import type { OmnidexEntryDetail } from "./omnidex-entry-detail";
import { omnidexDetailImageAspect } from "../category";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { clothingDetailPresentation } from "@/features/clothing/detail-presentation";
import type { HairDyeingRegion } from "@/features/clothing/hair-dyeing";
import { creaturesDetailPresentation } from "@/features/creatures/detail-presentation";
import { dishesDetailPresentation } from "@/features/dishes/detail-presentation";
import { furnitureDetailPresentation } from "@/features/furniture/detail-presentation";
import { miscellaneousDetailPresentation } from "@/features/miscellaneous/detail-presentation";
import { utilityUseSections } from "@/features/miscellaneous/utility-uses-presentation";
import { plantsDetailPresentation } from "@/features/plants/detail-presentation";
import type { OmnidexDetailPresentation } from "./omnidex-detail-presentation";
import { addRelationField, memberSection } from "../detail-relations";
import { fertilizerDetailFields } from "./fertilizer-fields";
import { gameplayUseSections } from "./gameplay-uses";
import type { OmnidexDetailDocument } from "./entry-request";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
} from "./item-relation-presentation";
import { RarityMarker } from "@/features/omnidex/rarity";
import { paymentShopFields, priceFields } from "./price-fields";
import type { CardDetailsIndex } from "./card-data";
import type { IngredientSellPrices } from "@/features/dishes/ingredient-prices";
import { FlowerDyeingResults } from "@/features/hair-dyeing/flower-dyeing-results";

export function OmnidexEntryPage({
  entry,
  model,
  overview,
  owner,
  quotes,
  sell,
  cardDetails,
  ingredientPrices,
  uses,
  related,
  hairDyeing,
}: OmnidexDetailDocument) {
  const presentation = omnidexDetailPresentation(
    model,
    overview.detailTags,
    hairDyeing,
    cardDetails,
    ingredientPrices,
  );
  const { image, classification, sections } = presentation;
  const detailSections = [...sections];
  if (model.category === "miscellaneous")
    detailSections.push(...utilityUseSections(related?.utilityDyeing));
  const { acquisitionHints } = entry;
  const acquisition = entry.initiallyAvailable
    ? [m.initially_available(), ...(acquisitionHints ?? [])]
    : (acquisitionHints ?? []);
  const acquisitionLabel = entry.memberKind
    ? entry.memberKind === "furniture"
      ? m.set_hint()
      : m.outfit_hint()
    : m.acquisition();
  const basicFields = outfitOwnerFields(owner);
  const { counterparts, sourceSeeds, groups: memberGroups } = model.relations;
  addRelationField(
    basicFields,
    model.category === "clothing" && model.detail.kind === "neighborOutfit"
      ? m.player_model()
      : m.neighbor_model(),
    "matching-outfit",
    counterparts,
  );
  const { sourceFields, encounterFields } = isletRelationFields(related?.islets);
  addRelationField(sourceFields, m.source_seed(), "tree-seeds", sourceSeeds);
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields,
    sourceFields,
    encounterFields,
    relatedFields:
      model.category === "creatures" && model.detail.kind === "item"
        ? relatedVignetteFields(related?.vignettes)
        : [],
    acquisitionFields: [
      {
        kind: "textList",
        label: acquisitionLabel,
        value: acquisition,
        separator: " ·",
      },
      ...(model.category === "miscellaneous" ? paymentShopFields(model.paymentShops) : []),
    ],
    fertilizerFields: fertilizerDetailFields(related?.fertilizer),
    priceFields: priceFields(entry.name, quotes, sell),
    giftPreferences: giftPreferenceGroup(related?.gifts),
  });
  if (uses)
    detailSections.push(
      ...gameplayUseSections({ ...uses, vignette: related?.vignettes.placements ?? [] }),
    );
  const flowerDyeing = related?.flowerDyeing;
  if (flowerDyeing)
    detailSections.push({
      id: "flower-dyeing",
      title: m.for_hair_dyeing(),
      content: (
        <>
          <p className="mb-3 text-xs text-muted-foreground">
            {m.dye_matching_color()} {flowerDyeing.tag}
          </p>
          <FlowerDyeingResults
            heading="h3"
            flowerName={entry.name}
            results={flowerDyeing.results}
          />
        </>
      ),
    });
  for (const group of memberGroups)
    detailSections.push(memberSection(group.id, group.title, group.items));
  return (
    <DetailPage
      image={image}
      imageAspect={omnidexDetailImageAspect(entry)}
      title={entry.name}
      titleLeading={entry.rarity !== null && <RarityMarker rarity={entry.rarity} />}
      titleMetadata={
        <OmnidexTitleMetadata row={entry} classification={classification} overview={overview} />
      }
      description={
        !related?.fertilizer.product &&
        entry.description && (
          <p className="text-sm/7 whitespace-pre-line text-muted-foreground">{entry.description}</p>
        )
      }
      fieldGroups={groups}
      sections={detailSections}
    />
  );
}

function omnidexDetailPresentation(
  model: OmnidexEntryDetail,
  tags: EntryOverview["detailTags"],
  hairDyeing: HairDyeingRegion[] | undefined,
  cardDetails: CardDetailsIndex | undefined,
  ingredientPrices: IngredientSellPrices | undefined,
): OmnidexDetailPresentation {
  switch (model.category) {
    case "furniture":
      return furnitureDetailPresentation(model.detail, tags, cardDetails);
    case "clothing":
      return clothingDetailPresentation(model.detail, hairDyeing, cardDetails);
    case "creatures":
      return creaturesDetailPresentation(model.detail);
    case "plants":
      return plantsDetailPresentation(model.detail, tags.origin);
    case "dishes":
      return dishesDetailPresentation(model.detail, tags.origin, cardDetails, ingredientPrices);
    case "miscellaneous":
      return miscellaneousDetailPresentation(model.detail);
  }
}
