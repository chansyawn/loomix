import type { CatalogCardKind } from "@loomix/schema/catalog";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { DetailFieldList } from "@/features/wiki-pages/detail-page/detail-field-list";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { DetailSectionLink } from "@/features/wiki-pages/detail-page/use-detail-toc";
import { catalogRelationEntry } from "../detail-relations";
import { ItemPurchasePrices, ItemRecyclePrices } from "../entry-detail/price-fields";
import type { CardDetail, CardDetailsIndex } from "../entry-detail/card-data";
import { catalogCardChapters, catalogEntryLocation, plantDropsAnchor } from "../entry-location";
import type { CardView, InspoCardView } from "./data";

type DetailCard = CardView & Partial<Pick<InspoCardView, "inspoBoxName" | "inspoBoxHint">>;

export function catalogCardsSection(
  kind: CatalogCardKind,
  cards: readonly DetailCard[],
  targetName: string,
  details: CardDetailsIndex | undefined,
  recipeSection?: string,
): DetailSection {
  return {
    ...catalogCardChapters[kind],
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
            <CardInformation
              card={card}
              detail={details?.[card.id]}
              targetName={targetName}
              recipeSection={recipeSection}
            />
          </li>
        ))}
      </ul>
    ),
  };
}

function CardInformation({
  card,
  detail,
  targetName,
  recipeSection,
}: {
  card: DetailCard;
  detail?: CardDetail;
  targetName: string;
  recipeSection?: string;
}) {
  const uses =
    card.kind === "appearanceUnlockCard"
      ? `解锁「${targetName}」外观`
      : card.kind === "inspoCard"
        ? `学习「${targetName}」的制作配方`
        : `学习「${targetName}」的烹饪配方`;
  const fields: DetailField[] = [];
  if (card.acquisitionHints?.length) {
    fields.push({
      kind: "textList",
      label: "获取方式",
      value: card.acquisitionHints,
      separator: " ·",
    });
  }
  if (detail?.trees.length) {
    fields.push({
      kind: "entries",
      label: "来源树木",
      value: detail.trees.map((tree) => ({
        ...catalogRelationEntry(tree),
        destination: { ...catalogEntryLocation(tree), hash: plantDropsAnchor },
      })),
    });
  }
  if (card.inspoBoxName) fields.push(textField("所属创想卡集", card.inspoBoxName));
  if (card.inspoBoxHint) fields.push(textField("卡集获取提示", card.inspoBoxHint));
  fields.push({
    kind: "content",
    label: "用途",
    value: (
      <p className="py-1">
        {uses}
        {recipeSection && (
          <DetailSectionLink
            section={recipeSection}
            className="ml-2 inline-block rounded-sm text-primary underline-offset-3 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            查看配方
          </DetailSectionLink>
        )}
      </p>
    ),
  });
  if (detail?.purchase?.length) {
    fields.push({
      kind: "content",
      label: "购买报价",
      value: <ItemPurchasePrices name={card.name} quotes={detail.purchase} />,
    });
  }
  if (detail?.recycle.length) {
    fields.push({
      kind: "content",
      label: "回收价格",
      value: <ItemRecyclePrices name={card.name} quotes={detail.recycle} />,
    });
  }

  return (
    <div className="grid min-w-0 gap-2">
      <h3 className="text-sm font-medium wrap-anywhere">{card.name}</h3>
      <DetailFieldList fields={fields} maxColumns={1} />
    </div>
  );
}
