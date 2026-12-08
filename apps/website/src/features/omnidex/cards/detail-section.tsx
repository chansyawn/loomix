import type { ReactNode } from "react";
import type { CatalogCardKind } from "@loomix/schema/catalog";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { CardFaceImage } from "@/features/resources/card-face-image";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailSectionLink } from "@/features/wiki-pages/detail-page/use-detail-toc";
import { ItemPurchasePrices, ItemRecyclePrices } from "../entry-detail/price-fields";
import type { CardDetail, CardDetailsIndex } from "../entry-detail/card-data";
import { catalogCardChapters, catalogEntryLocation } from "../entry-location";
import type { CardView, InspoCardView } from "./data";

type DetailCard = CardView & Partial<Pick<InspoCardView, "inspoBoxName" | "inspoBoxHint">>;
const treeSourceLabels = { felling: "砍树掉落", fruit: "果实产物" } as const;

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
  return (
    <div className="grid min-w-0 gap-2">
      <h3 className="text-sm font-medium wrap-anywhere">{card.name}</h3>
      <dl className="grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 text-sm/6">
        <CardField label="获取渠道">
          <CardSources card={card} detail={detail} />
        </CardField>
        <CardField label="用途">
          <span>{uses}</span>
          {recipeSection && (
            <DetailSectionLink
              section={recipeSection}
              className="ml-2 inline-block rounded-sm text-primary underline-offset-3 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              查看配方
            </DetailSectionLink>
          )}
        </CardField>
        {detail?.purchase?.length ? (
          <CardField label="购买报价">
            <ItemPurchasePrices name={card.name} quotes={detail.purchase} />
          </CardField>
        ) : null}
        {detail?.recycle.length ? (
          <CardField label="回收价格">
            <ItemRecyclePrices name={card.name} quotes={detail.recycle} />
          </CardField>
        ) : null}
      </dl>
    </div>
  );
}

function CardField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </>
  );
}

function CardSources({ card, detail }: { card: DetailCard; detail?: CardDetail }) {
  const trees = detail?.trees ?? [];
  const shops = detail?.purchase?.map(({ name }) => name) ?? [];
  const confirmedHints = new Set(shops);
  if (trees.some((tree) => tree.sources.includes("felling"))) confirmedHints.add("伐木");
  const hints = [...new Set(card.acquisitionHints)].filter((hint) => !confirmedHints.has(hint));
  if (!trees.length && !shops.length && !hints.length && !card.inspoBoxName && !card.inspoBoxHint)
    return <span className="text-muted-foreground">暂无已确认渠道</span>;
  return (
    <div className="grid min-w-0 gap-1">
      {trees.length > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-x-3">
          {trees.map((tree) => (
            <li key={tree.id} className="max-w-full min-w-0">
              <GameplayRelationItem
                variant="inline"
                name={tree.name}
                media={tree.image}
                destination={{ ...catalogEntryLocation(tree), hash: "plant-drops" }}
                note={tree.sources.map((source) => treeSourceLabels[source]).join("、")}
              />
            </li>
          ))}
        </ul>
      )}
      {shops.length > 0 && <span>{shops.join("、")}购买</span>}
      {hints.length > 0 && (
        <span className="whitespace-pre-line">游戏提示 · {hints.join("\n")}</span>
      )}
      {card.inspoBoxName && <span>所属创想卡集 · {card.inspoBoxName}</span>}
      {card.inspoBoxHint && card.inspoBoxHint !== hints.join("\n") && (
        <span className="whitespace-pre-line text-muted-foreground">
          卡集获取提示 · {card.inspoBoxHint}
        </span>
      )}
    </div>
  );
}
