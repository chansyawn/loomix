import type { CatalogEntryRow } from "../data/catalog";
import type { EntryOverview } from "./entry-overview";
import { CatalogTitleMetadata, overviewFieldGroups } from "./overview-fields";
import type { CatalogEntryDetail } from "./catalog-entry-detail";
import { catalogDetailImageAspect } from "../category";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { DetailPage } from "@/features/wiki-pages/detail-page/detail-page";
import { anchorScrollTop, findWikiScroll, wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import { dressUpDetailPresentation } from "../dress-up/detail-presentation";
import type { HairDyeingRegion, ReadHairDyeing } from "../dress-up/hair-dyeing";
import { useResource, type ResourceState } from "@/features/resources/use-resource";
import type { readOutfitNeighbor } from "../neighbor-outfit/detail";
import { creaturesDetailPresentation } from "../creatures/detail-presentation";
import { dishesDetailPresentation } from "../dishes/detail-presentation";
import { furnitureDetailPresentation } from "../furniture/detail-presentation";
import { miscellaneousDetailPresentation } from "../miscellaneous/detail-presentation";
import { utilityUseSections } from "../miscellaneous/utility-uses-presentation";
import { plantsDetailPresentation } from "../plants/detail-presentation";
import type { CatalogDetailPresentation } from "./catalog-detail-presentation";
import { catalogEntryNavigation } from "./detail-navigation";
import { fertilizerBlendSections } from "./fertilizer-blend-sections";
import { gameplayUseSections } from "./gameplay-uses";
import type { catalogGameplayUses } from "./gameplay-uses-model";
import type { ItemRelationReaders } from "./item-relations";
import {
  giftPreferenceGroup,
  isletRelationFields,
  outfitOwnerFields,
  relatedVignetteFields,
  RelationLoadError,
} from "./item-relation-presentation";
import { useOmnidexOrigin } from "../navigation";
import { QualityMarker } from "@/features/omnidex/quality";
import { paymentShopFields, priceFields } from "./price-fields";
import type { CardDetailsIndex, IngredientRecycleIndex } from "./card-data";
import type { ShopRecycleQuote } from "@/features/shops/quotes";
import { FlowerDyeingResults } from "../../topics/hair-dyeing/flower-dyeing-results";
import { useElementScrollRestoration, useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useRef } from "react";

export function CatalogEntryPage({
  record,
  model,
  overview,
  readOwner,
  quotes,
  recycle,
  cardDetails,
  ingredientPrices,
  uses,
  relations,
  readHairDyeing,
}: {
  record: CatalogEntryRow;
  model: CatalogEntryDetail;
  overview: EntryOverview;
  readOwner?: () => ReturnType<typeof readOutfitNeighbor>;
  quotes?: ShopPurchaseQuotes[];
  recycle?: readonly ShopRecycleQuote[];
  cardDetails?: CardDetailsIndex;
  ingredientPrices?: IngredientRecycleIndex;
  uses?: ReturnType<typeof catalogGameplayUses>;
  relations?: ItemRelationReaders;
  readHairDyeing?: ReadHairDyeing;
}) {
  const content = useRef<HTMLDivElement>(null);
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const origin = useOmnidexOrigin();
  const { hash, historyKey } = useRouterState({
    select: ({ location }) => ({ hash: location.hash, historyKey: location.state.__TSR_key }),
    structuralSharing: true,
  });
  const landedChapter = useRef<{ hash: string; historyKey?: string } | undefined>(undefined);
  const pendingScroll = useRef<{ element: HTMLElement; from: number; to: number } | null>(null);
  const pendingAnchor = useRef<string | undefined>(undefined);
  function beforeRelationsChange() {
    const element = findWikiScroll(content.current);
    if (hash) {
      const target = content.current?.querySelector<HTMLElement>(`#${CSS.escape(hash)}`);
      if (
        !target ||
        (element && Math.abs(element.scrollTop - anchorScrollTop(element, target)) <= 1)
      )
        pendingAnchor.current = hash;
    }
    if (!element || !restore) return;
    const maxScroll = Math.max(0, element.scrollHeight - element.clientHeight);
    if (restore.scrollY > maxScroll && element.scrollTop === maxScroll)
      pendingScroll.current = { element, from: maxScroll, to: restore.scrollY };
  }
  const owner = useResource(readOwner, beforeRelationsChange);
  const gifts = useResource(relations?.gifts, beforeRelationsChange);
  const islets = useResource(relations?.islets, beforeRelationsChange);
  const vignettes = useResource(relations?.vignettes, beforeRelationsChange);
  const flowerDyeing = useResource(relations?.flowerDyeing, beforeRelationsChange);
  const fertilizerBlend = useResource(relations?.fertilizerBlend, beforeRelationsChange);
  const utilityDyeing = useResource(relations?.utilityDyeing, beforeRelationsChange);
  useLayoutEffect(() => {
    const element = findWikiScroll(content.current);
    const target = hash
      ? content.current?.querySelector<HTMLElement>(`#${CSS.escape(hash)}`)
      : null;
    const firstLanding =
      target?.hasAttribute("data-detail-section") &&
      (landedChapter.current?.hash !== hash || landedChapter.current?.historyKey !== historyKey);
    if (firstLanding) landedChapter.current = { hash, historyKey };
    const alignChapter = pendingAnchor.current === hash || (firstLanding && !restore);
    pendingAnchor.current = undefined;
    const scroll = pendingScroll.current;
    pendingScroll.current = null;
    if (target && element && alignChapter) element.scrollTop = anchorScrollTop(element, target);
    else if (scroll && scroll.element.scrollTop === scroll.from)
      scroll.element.scrollTop = scroll.to;
  }, [
    hash,
    historyKey,
    restore,
    gifts,
    islets,
    vignettes,
    flowerDyeing,
    utilityDyeing,
    owner,
    fertilizerBlend,
  ]);
  const useSections =
    uses &&
    gameplayUseSections(
      { ...uses, vignette: vignettes?.status === "ready" ? vignettes.value.placements : [] },
      vignettes?.status === "error" && (
        <RelationLoadError label="小栖地布景用途" retry={vignettes.retry} />
      ),
    );
  const hairDyeing = useResource(readHairDyeing);
  const presentation = catalogDetailPresentation(
    model,
    overview.detailTags,
    hairDyeing,
    cardDetails,
    ingredientPrices,
  );
  const { image, classification, sections } = presentation;
  const detailSections = [...sections];
  if (model.category === "miscellaneous") detailSections.push(...utilityUseSections(utilityDyeing));
  const { acquisitionHints } = record.record;
  const acquisition =
    "kind" in record.record &&
    record.record.kind === "appearance" &&
    record.record.initiallyAvailable
      ? ["初始可用", ...(acquisitionHints ?? [])]
      : (acquisitionHints ?? []);
  const acquisitionLabel =
    "memberKind" in record.record
      ? record.record.memberKind === "furniture"
        ? "套组获取提示"
        : "套装获取提示"
      : "获取方式";
  const groups = overviewFieldGroups(overview, presentation, {
    basicFields: outfitOwnerFields(owner),
    ...isletRelationFields(islets),
    relatedFields:
      model.category === "creatures" && model.detail.kind === "item"
        ? relatedVignetteFields(vignettes)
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
    priceFields: priceFields(record.name, quotes, recycle),
    giftPreferences: giftPreferenceGroup(gifts),
  });
  if (useSections) detailSections.push(...useSections);
  detailSections.push(...fertilizerBlendSections(fertilizerBlend));
  const dyeingContent =
    flowerDyeing?.status === "error" ? (
      <RelationLoadError label="花朵染发用途" retry={flowerDyeing.retry} />
    ) : flowerDyeing?.status === "ready" && flowerDyeing.value ? (
      <>
        <p className="mb-3 text-xs text-muted-foreground">染发匹配色 · {flowerDyeing.value.tag}</p>
        <FlowerDyeingResults
          heading="h3"
          flowerName={record.name}
          results={flowerDyeing.value.results}
        />
      </>
    ) : null;
  if (dyeingContent)
    detailSections.push({ id: "flower-dyeing", title: "用于染发", content: dyeingContent });
  return (
    <div ref={content}>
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
    </div>
  );
}

function catalogDetailPresentation(
  model: CatalogEntryDetail,
  tags: EntryOverview["detailTags"],
  hairDyeing: ResourceState<HairDyeingRegion[]> | undefined,
  cardDetails: CardDetailsIndex | undefined,
  ingredientPrices: IngredientRecycleIndex | undefined,
): CatalogDetailPresentation {
  switch (model.category) {
    case "furniture":
      return furnitureDetailPresentation(model.detail, tags, cardDetails);
    case "dressUp":
      return dressUpDetailPresentation(model.detail, hairDyeing, cardDetails);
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
