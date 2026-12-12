import { m } from "@/paraglide/messages.js";
import type { EntryOverview } from "./entry-overview";
import { OmnidexTitleMetadata, overviewFieldGroups } from "./overview-fields";
import type { OmnidexEntryDetail } from "./omnidex-entry-detail";
import { omnidexDetailImageAspect } from "../category";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { anchorScrollTop, findWikiScroll, wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import { clothingDetailPresentation } from "@/features/clothing/detail-presentation";
import type { HairDyeingRegion } from "@/features/clothing/hair-dyeing";
import { creaturesDetailPresentation } from "@/features/creatures/detail-presentation";
import { dishesDetailPresentation } from "@/features/dishes/detail-presentation";
import { furnitureDetailPresentation } from "@/features/furniture/detail-presentation";
import { miscellaneousDetailPresentation } from "@/features/miscellaneous/detail-presentation";
import { utilityUseSections } from "@/features/miscellaneous/utility-uses-presentation";
import { plantsDetailPresentation } from "@/features/plants/detail-presentation";
import type { OmnidexDetailPresentation } from "./omnidex-detail-presentation";
import { omnidexEntryNavigation } from "./detail-navigation";
import { fertilizerDetailFields } from "./fertilizer-fields";
import { gameplayUseSections } from "./gameplay-uses";
import type { OmnidexDetailDocument } from "./entry-request";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
} from "./item-relation-presentation";
import { useOmnidexOrigin } from "../navigation";
import { RarityMarker } from "@/features/omnidex/rarity";
import { paymentShopFields, priceFields } from "./price-fields";
import type { CardDetailsIndex } from "./card-data";
import type { IngredientSellPrices } from "@/features/dishes/ingredient-prices";
import { FlowerDyeingResults } from "@/features/hair-dyeing/flower-dyeing-results";
import { useElementScrollRestoration, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useRef } from "react";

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
  const content = useRef<HTMLDivElement>(null);
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const origin = useOmnidexOrigin();
  const { hash, historyKey } = useRouterState({
    select: ({ location }) => ({ hash: location.hash, historyKey: location.state.__TSR_key }),
    structuralSharing: true,
  });
  const landedChapter = useRef<{ hash: string; historyKey?: string } | undefined>(undefined);
  useLayoutEffect(() => {
    if (
      !hash ||
      (landedChapter.current?.hash === hash && landedChapter.current.historyKey === historyKey)
    )
      return;
    const target = content.current?.querySelector<HTMLElement>(`#${CSS.escape(hash)}`);
    if (!target?.hasAttribute("data-detail-section")) return;
    landedChapter.current = { hash, historyKey };
    const scrollport = findWikiScroll(content.current);
    if (scrollport && !restore) scrollport.scrollTop = anchorScrollTop(scrollport, target);
  }, [hash, historyKey, restore]);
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
  const { acquisitionHints } = entry.record;
  const acquisition =
    "kind" in entry.record && entry.record.kind === "appearance" && entry.record.initiallyAvailable
      ? [m.initially_available(), ...(acquisitionHints ?? [])]
      : (acquisitionHints ?? []);
  const acquisitionLabel =
    "memberKind" in entry.record
      ? entry.record.memberKind === "furniture"
        ? m.set_hint()
        : m.outfit_hint()
      : m.acquisition();
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields: outfitOwnerFields(owner),
    ...isletRelationFields(related?.islets),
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
  return (
    <div ref={content}>
      <DetailPage
        image={image}
        imageAspect={omnidexDetailImageAspect(entry.record)}
        title={entry.name}
        titleLeading={entry.rarity !== null && <RarityMarker rarity={entry.rarity} />}
        titleMetadata={
          <OmnidexTitleMetadata
            row={entry}
            classification={
              "kind" in entry.record && entry.record.kind === "utilityItem"
                ? m.utility_item()
                : classification
            }
          />
        }
        description={
          !related?.fertilizer.product &&
          entry.description && (
            <p className="text-sm/7 whitespace-pre-line text-muted-foreground">
              {entry.description}
            </p>
          )
        }
        fieldGroups={groups}
        sections={detailSections}
        relatedNavigation={omnidexEntryNavigation(model.navigation, origin)}
      />
    </div>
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
