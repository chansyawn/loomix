import { omnidexDetailPresentation } from "./presentation";
import { m } from "@/paraglide/messages.js";
import { OmnidexTitleMetadata, overviewFieldGroups } from "./overview-fields";
import { omnidexDetailImageAspect } from "../category";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { utilityUseSections } from "@/features/miscellaneous/utility-uses-presentation";
import { addRelationField, memberSection } from "./relation-fields";
import { fertilizerDetailFields } from "./fertilizer-fields";
import { gameplayUseSections } from "./gameplay-uses";
import type { OmnidexDetailDocument } from "./document";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
} from "./item-relation-presentation";
import { RarityMarker } from "../display/rarity";
import { paymentShopFields, priceFields } from "./price-fields";
import { FlowerDyeingResults } from "@/features/hair-dyeing/flower-dyeing-results";

export function OmnidexEntryPage(document: OmnidexDetailDocument) {
  const { entry, model, overview, owner, quotes, sell, uses, itemRelations } = document;
  const presentation = omnidexDetailPresentation(document);
  const { image, classification, sections } = presentation;
  const detailSections = [...sections];
  if (model.category === "miscellaneous")
    detailSections.push(...utilityUseSections(itemRelations?.utilityDyeing));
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
  addRelationField(sourceFields, m.source_seed(), "tree-seeds", sourceSeeds);
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields,
    sourceFields,
    encounterFields,
    relatedFields: relatedVignetteFields(itemRelations?.vignettes),
    acquisitionFields: [
      {
        kind: "textList",
        label: acquisitionLabel,
        value: acquisition,
        separator: " ·",
      },
      ...(model.category === "miscellaneous" ? paymentShopFields(model.paymentShops) : []),
    ],
    fertilizerFields: fertilizerDetailFields(itemRelations?.fertilizer),
    priceFields: priceFields(entry.name, quotes, sell),
    giftPreferences: giftPreferenceGroup(itemRelations?.gifts),
  });
  if (uses) detailSections.push(...gameplayUseSections(uses));
  const flowerDyeing = itemRelations?.flowerDyeing;
  if (flowerDyeing)
    detailSections.push({
      id: "flower-dyeing",
      title: m.for_hair_dyeing(),
      content: (
        <>
          <p className="mb-3 type-caption text-muted-foreground">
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
        !itemRelations?.fertilizer.product &&
        entry.description && (
          <p className="type-body whitespace-pre-line text-muted-foreground">{entry.description}</p>
        )
      }
      fieldGroups={groups}
      sections={detailSections}
    />
  );
}
