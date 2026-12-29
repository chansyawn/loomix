import { hintLabels } from "../acquisition-hints";
import { m } from "@/paraglide/messages.js";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { exclusiveSourceField } from "../entry-detail/exclusive-source";
import { cn } from "@/ui/lib/utils";
import type { CatalogCardKind } from "@loomix/schema/catalog";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { DetailFieldList } from "@/features/wiki-pages/detail-page/detail-field-list";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexRelationEntry } from "../entry-detail/relation-fields";
import { guidePages } from "@/features/handbook/guide-pages";
import { gatheringSourceFields } from "@/features/handbook/activities/gathering/source-fields";
import { remainingSourceHints } from "@/features/handbook/activities/gathering/labels";
import { sourceGiftBoxFields } from "../entry-detail/gift-box-fields";
import { ItemPurchasePrices, ItemSellPrices } from "../entry-detail/price-fields";
import type { CardDetail, CardDetailsIndex } from "../entry-detail/card-data";
import { omnidexCardChapters, omnidexEntryLocation, plantDropsAnchor } from "../entry-location";
import type { CardView, InspoCardView } from "./data";

type DetailCard = CardView & Partial<Pick<InspoCardView, "inspoBoxName" | "inspoBoxHint">>;

export function omnidexCardsSection(
  kind: CatalogCardKind,
  cards: readonly DetailCard[],
  details: CardDetailsIndex | undefined,
  exclusive?: RewardRelations["exclusive"],
): DetailSection {
  return {
    ...omnidexCardChapters[kind],
    count: cards.length,
    guides: kind === "inspoCard" ? [guidePages.creatingFurniture] : undefined,
    content: (
      <ul className="@container/card-details grid min-w-0 gap-4">
        {cards.map((card) => (
          <CardInformation
            key={card.id}
            card={card}
            detail={details?.[card.id]}
            exclusive={exclusive}
          />
        ))}
      </ul>
    ),
  };
}

function CardInformation({
  card,
  detail,
  exclusive,
}: {
  card: DetailCard;
  detail?: CardDetail;
  exclusive?: RewardRelations["exclusive"];
}) {
  const fields: DetailField[] = [];
  const hints = remainingSourceHints(card.acquisitionHints, detail?.gatheringSources);
  const labels = hintLabels(hints);
  const source = exclusiveSourceField(
    exclusive,
    { id: card.id, acquisitionHints: hints },
    m.acquisition(),
  );
  if (source) fields.push(source);
  else if (labels.length) {
    fields.push({
      kind: "textList",
      label: m.acquisition(),
      value: labels,
      separator: " ·",
    });
  }
  fields.push(...gatheringSourceFields(card.id, detail?.gatheringSources));
  fields.push(...sourceGiftBoxFields(detail?.sourceGiftBoxes));
  if (detail?.trees.length) {
    fields.push({
      kind: "entries",
      label: m.source_tree(),
      value: detail.trees.map((tree) => ({
        ...omnidexRelationEntry(tree),
        destination: { ...omnidexEntryLocation(tree), hash: plantDropsAnchor },
      })),
    });
  }
  if (card.inspoBoxName) fields.push(textField(m.inspo_box(), card.inspoBoxName));
  if (card.inspoBoxHint) fields.push(textField(m.inspo_box_hint(), card.inspoBoxHint));
  if (detail?.purchase?.length) {
    fields.push({
      kind: "content",
      label: m.purchase_offer(),
      value: <ItemPurchasePrices name={card.name} quotes={detail.purchase} />,
    });
  }
  if (detail?.sell.length) {
    fields.push({
      kind: "content",
      label: m.sell_price(),
      value: <ItemSellPrices name={card.name} quotes={detail.sell} />,
    });
  }

  const description = card.kind === "appearanceUnlockCard" ? undefined : card.description?.trim();
  const hasFields = fields.length > 0;
  return (
    <li
      className={cn(
        "grid min-w-0 items-center gap-3 card-panel",
        description || hasFields
          ? "grid-cols-[5rem_minmax(0,1fr)] @md/card-details:grid-cols-[7rem_minmax(0,1fr)] @md/card-details:gap-x-4 @md/card-details:gap-y-2"
          : "grid-cols-[3.5rem_minmax(0,1fr)]",
      )}
    >
      <CardFaceImage
        face={card.face}
        className={cn("w-full", hasFields && "@md/card-details:row-span-2")}
      />
      <div className={cn("grid min-w-0 gap-1", hasFields && "@md/card-details:self-end")}>
        <h3 className="type-name wrap-anywhere">{card.name}</h3>
        {description && (
          <p className="type-body wrap-anywhere whitespace-pre-line text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {hasFields && (
        <div className="col-span-full min-w-0 @md/card-details:col-span-1 @md/card-details:self-start">
          <DetailFieldList fields={fields} />
        </div>
      )}
    </li>
  );
}
