import { m } from "@/paraglide/messages.js";
import type { CatalogCardKind } from "@loomix/schema/catalog";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { DetailFieldList } from "@/features/wiki-pages/detail-page/detail-field-list";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { omnidexRelationEntry } from "../entry-detail/relation-fields";
import { ItemPurchasePrices, ItemSellPrices } from "../entry-detail/price-fields";
import type { CardDetail, CardDetailsIndex } from "../entry-detail/card-data";
import { omnidexCardChapters, omnidexEntryLocation, plantDropsAnchor } from "../entry-location";
import type { CardView, InspoCardView } from "./data";

type DetailCard = CardView & Partial<Pick<InspoCardView, "inspoBoxName" | "inspoBoxHint">>;

export function omnidexCardsSection(
  kind: CatalogCardKind,
  cards: readonly DetailCard[],
  details: CardDetailsIndex | undefined,
): DetailSection {
  return {
    ...omnidexCardChapters[kind],
    count: cards.length,
    content: (
      <ul className="@container/card-details grid min-w-0 gap-4">
        {cards.map((card) => (
          <li
            key={card.id}
            className="grid min-w-0 items-start gap-3 @min-[26rem]/card-details:grid-cols-[7.5rem_minmax(0,1fr)] @min-[26rem]/card-details:gap-4"
          >
            <CardFaceImage
              face={card.face}
              className="mx-auto w-full max-w-30 @min-[26rem]/card-details:mx-0"
            />
            <CardInformation card={card} detail={details?.[card.id]} />
          </li>
        ))}
      </ul>
    ),
  };
}

function CardInformation({ card, detail }: { card: DetailCard; detail?: CardDetail }) {
  const fields: DetailField[] = [];
  if (card.acquisitionHints?.length) {
    fields.push({
      kind: "textList",
      label: m.acquisition(),
      value: card.acquisitionHints,
      separator: " ·",
    });
  }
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

  return (
    <div className="grid min-w-0 gap-2">
      <div className="grid min-w-0 gap-1">
        <h3 className="text-sm font-medium wrap-anywhere">{card.name}</h3>
        {card.kind !== "appearanceUnlockCard" && card.description?.trim() && (
          <p className="text-sm/6 wrap-anywhere whitespace-pre-line text-muted-foreground">
            {card.description}
          </p>
        )}
      </div>
      {fields.length > 0 && <DetailFieldList fields={fields} />}
    </div>
  );
}
