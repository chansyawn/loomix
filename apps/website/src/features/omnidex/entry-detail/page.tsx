import { rewardPresentation } from "./reward-fields";
import { seasonLocation } from "@/features/seasons/search";
import { omnidexDetailPresentation } from "./presentation";
import { m } from "@/paraglide/messages.js";
import { OmnidexTitleMetadata, overviewFieldGroups } from "./overview-fields";
import { omnidexDetailImageAspect } from "../category";
import { RarityMarker } from "../display/rarity";
import { DetailPage, type DetailPageProps } from "@/features/wiki-pages/detail-page/detail-page";
import { utilityUseSections } from "@/features/miscellaneous/utility-uses-presentation";
import { addRelationField, memberSection } from "./relation-fields";
import { fertilizerDetailFields } from "./fertilizer-fields";
import { gameplayUseSections } from "./gameplay-uses";
import {
  giftBoxAcquisitionFields,
  giftBoxRewardsSection,
  sourceGiftBoxFields,
} from "./gift-box-fields";
import type { OmnidexDetailDocument } from "./document";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
} from "./item-relation-presentation";
import { OmnidexArtwork } from "./artwork";
import { paymentShopFields, priceFields } from "./price-fields";
import { FlowerDyeingResults } from "@/features/hair-dyeing/flower-dyeing-results";
import { flowerDyeingLocation } from "@/features/hair-dyeing/search";
import { gatheringSourceFields } from "@/features/handbook/activities/gathering/source-fields";
import { GatheringPreview } from "@/features/handbook/activities/gathering/preview";
import { HangoutPreview } from "@/features/handbook/activities/hangouts/preview";
import { hangoutSourceField } from "@/features/handbook/activities/hangouts/source-field";
import { CreatureSpawnSources } from "./creature-spawns";

export function OmnidexEntryPage(document: OmnidexDetailDocument) {
  return <DetailPage {...omnidexDetailProps(document)} />;
}

export function omnidexDetailProps(document: OmnidexDetailDocument): DetailPageProps {
  const { entry, model, overview, owner, quotes, sell, uses, itemRelations } = document;
  const presentation = omnidexDetailPresentation(document);
  const { classification, sections } = presentation;
  const rewards = rewardPresentation(document);
  const detailSections = [...sections, ...rewards.sections];
  if (itemRelations?.creatureSpawns)
    detailSections.unshift({
      id: "starsea-spawns",
      title: m.starsea_regional_spawns(),
      content: <CreatureSpawnSources sources={itemRelations.creatureSpawns} />,
    });
  if (model.category === "miscellaneous")
    detailSections.push(...utilityUseSections(itemRelations?.utilityDyeing));
  const box = itemRelations?.giftBox;
  if (box) detailSections.push(giftBoxRewardsSection(box));
  const fertilizer = fertilizerDetailFields(itemRelations?.fertilizer);
  const basicFields = [...outfitOwnerFields(owner), ...fertilizer.effects];
  if (entry.themeSeasons?.length)
    basicFields.unshift({
      kind: "tags",
      label: m.nav_seasons(),
      value: entry.themeSeasons.map((mark) => ({
        key: mark.id,
        name: mark.name,
        destination: seasonLocation(mark.id),
      })),
    });
  const { counterparts, sourceSeeds, groups: memberGroups } = model.memberRelations;
  addRelationField(
    basicFields,
    model.category === "clothing" && model.detail.kind === "neighborOutfit"
      ? m.player_model()
      : m.neighbor_model(),
    "matching-outfit",
    counterparts,
  );
  const { sourceFields, encounterFields } = isletRelationFields(itemRelations?.islets);
  if (box) sourceFields.push(...giftBoxAcquisitionFields(box));
  sourceFields.push(...gatheringSourceFields(entry.id, itemRelations?.gatheringSources));
  if (itemRelations?.hangoutSources)
    sourceFields.push(hangoutSourceField(entry.id, itemRelations.hangoutSources));
  sourceFields.push(...sourceGiftBoxFields(itemRelations?.sourceGiftBoxes));
  addRelationField(sourceFields, m.source_seed(), "tree-seeds", sourceSeeds);
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields,
    completion: rewards.completion,
    sourceFields,
    sourceHandbook:
      itemRelations?.gatheringSources || itemRelations?.hangoutSources ? (
        <>
          {itemRelations.gatheringSources && <GatheringPreview item={entry.id} />}
          {itemRelations.hangoutSources && <HangoutPreview />}
        </>
      ) : undefined,
    encounterFields,
    relatedFields: relatedVignetteFields(itemRelations?.vignettes),
    acquisitionFields: [
      ...rewards.acquisitionFields,
      ...(model.category === "miscellaneous"
        ? paymentShopFields(model.paymentShops, document.rewards?.offers?.length)
        : []),
    ],
    fertilizerFields: fertilizer.uses,
    priceFields: priceFields(entry.name, quotes, sell),
    giftPreferences: giftPreferenceGroup(itemRelations?.gifts),
  });
  if (uses) detailSections.push(...gameplayUseSections(uses));
  const flowerDyeing = itemRelations?.flowerDyeing;
  if (flowerDyeing)
    detailSections.push({
      id: "flower-dyeing",
      title: m.for_hair_dyeing(),
      link: {
        label: m.find_recipes_with_flower(),
        destination: flowerDyeingLocation(entry.id, flowerDyeing.results),
      },
      content: <FlowerDyeingResults flower={entry} {...flowerDyeing} />,
    });
  for (const group of memberGroups)
    detailSections.push(memberSection(group.id, group.title, group.items));
  return {
    image: <OmnidexArtwork entry={entry} model={model} />,
    imageAspect: omnidexDetailImageAspect(entry),
    title: entry.name,
    guides: fertilizer.guides ?? presentation.guides,
    titleLeading: entry.rarity !== null && <RarityMarker rarity={entry.rarity} />,
    titleMetadata: (
      <OmnidexTitleMetadata row={entry} classification={classification} overview={overview} />
    ),
    description: !itemRelations?.fertilizer.product && entry.description,
    fieldGroups: groups,
    sections: detailSections,
  };
}
