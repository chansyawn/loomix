import assert from "node:assert/strict";
import type { GiftBox, GiftBoxSource } from "@loomix/schema/catalog";
import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { RandomPool, RandomPoolRecords } from "../random-pools/model.ts";
import type { ContentContext } from "./context.ts";
import { splitTags } from "./model.ts";
import type { readPurchaseOffers } from "./purchases/read.ts";

export interface ObservedGiftBox {
  giftBox: GiftBox;
  evidence: EvidenceSource[];
}

type BoxContext = Pick<ContentContext, "tables" | "main" | "randomPools">;
type BoxLinks = Pick<RandomPoolRecords, "references" | "treasureGifts">;
type Purchases = ReturnType<typeof readPurchaseOffers>;
type BoxPurchases = Pick<Purchases, "data" | "proofs"> & {
  diagnostics: Pick<Purchases["diagnostics"], "rows" | "entrances">;
};
type Acquisition = { itemId: number; source?: GiftBoxSource; evidence: EvidenceSource[] };

function simpleEntry(entry: RandomPool["entries"][number]) {
  return (
    entry.field6 === null &&
    entry.field7 === null &&
    entry.trackerId === null &&
    entry.tier === null &&
    entry.field14 === null &&
    entry.limitCode === null
  );
}

function readRewards(pool: RandomPool, listed: ReadonlySet<number>): GiftBox["rewards"] {
  const seen = new Set<number>();
  return pool.entries.map((entry) => {
    const { itemId, quantity, weight } = entry;
    assert.ok(
      entry.policy === 2 &&
        simpleEntry(entry) &&
        quantity &&
        weight &&
        listed.has(itemId) &&
        !seen.has(itemId),
      `礼盒池 ${pool.id} 的候选 ${itemId} 需复核，不能只发布部分奖励`,
    );
    seen.add(itemId);
    return { itemId, quantity, weight };
  });
}

function shopAcquisitions(
  { data, proofs, diagnostics }: BoxPurchases,
  boxIds: ReadonlySet<number>,
) {
  const result: Acquisition[] = [];
  // 已确认的报价由购买关系提供。只有店页可达、货币未确认的商品单独保留店铺。
  const deliveries = new Map(
    proofs
      .filter((proof) => proof.fieldPath === "deliveredItemId")
      .map((proof) => [proof.entity.id, proof]),
  );
  for (const offer of data.purchaseOffers) {
    if (!boxIds.has(offer.deliveredItemId)) continue;
    const proof = deliveries.get(offer.id);
    assert.ok(proof?.status === "confirmed", `礼盒报价缺少交付依据 ${offer.id}`);
    result.push({ itemId: offer.deliveredItemId, evidence: proof.sources });
  }
  for (const row of diagnostics.rows) {
    if (!boxIds.has(row.itemId)) continue;
    for (const { shopId, reason } of row.outcomes) {
      if (!shopId || reason !== "currency_unconfirmed") continue;
      const pages = diagnostics.entrances.filter(
        (page) => page.groupId === row.groupId && page.shopId === shopId,
      );
      assert.ok(pages.length, `礼盒商品缺少店页 ${row.goodsId}`);
      result.push({
        itemId: row.itemId,
        source: { kind: "shop", shopId },
        evidence: [row.source, ...pages.flatMap((page) => page.sources)],
      });
    }
  }
  return result;
}

function hangoutAcquisitions(
  { randomPools }: BoxContext,
  { references, treasureGifts }: BoxLinks,
  boxIds: ReadonlySet<number>,
) {
  const result: Acquisition[] = [];
  for (const ref of references) {
    if (ref.kind !== "hangout" || ref.outcome !== "win") continue;
    for (const entry of randomPools.get(ref.poolId)!.entries) {
      if (!boxIds.has(entry.itemId)) continue;
      assert.ok(
        entry.policy === 1 && simpleEntry(entry) && entry.quantity && entry.weight,
        `友邻获胜池 ${ref.poolId} 的礼盒交付条件需复核`,
      );
      result.push({
        itemId: entry.itemId,
        source: { kind: "hangoutWin", activity: ref.activity },
        evidence: [ref.source, entry.source],
      });
    }
  }
  for (const gift of treasureGifts)
    result.push({
      itemId: gift.itemId,
      source: { kind: "hangoutTreasure" },
      evidence: [gift.source],
    });
  return result;
}

function visitorAcquisitions({ tables, main }: BoxContext): Acquisition[] {
  const { tagType } = profile.fields.items;
  return tables.rows(profile.roots.visitorGifts).map((row) => {
    const itemId = tables.id(row);
    const receivedId = tables.uint(row, 1);
    const sent = main.get(itemId);
    const received = main.get(receivedId);
    assert.ok(
      sent &&
        received &&
        receivedId &&
        splitTags(tables.string(sent, tagType)).includes("可赠送礼物") &&
        splitTags(tables.string(received, tagType)).includes("可开启礼物"),
      `访客礼物的赠送与开启身份需复核 ${itemId}`,
    );
    return {
      itemId: receivedId,
      source: { kind: "visitorGift", itemId },
      evidence: [
        fieldSource(row, [0, 1]),
        fieldSource(sent, [0, tagType]),
        fieldSource(received, [0, tagType]),
      ],
    };
  });
}

export function readGiftBoxes(
  context: BoxContext,
  links: BoxLinks,
  purchases: BoxPurchases,
  listed: ReadonlySet<number>,
) {
  const { tables, main, randomPools } = context;
  const { type } = profile.fields.items;
  const boxes = links.references.filter((ref) => ref.kind === "randomBox");
  const boxIds = new Set(boxes.map(({ itemId }) => itemId));
  const acquisitions = groupBy(
    [
      ...shopAcquisitions(purchases, boxIds),
      ...hangoutAcquisitions(context, links, boxIds),
      ...visitorAcquisitions(context),
    ],
    ({ itemId }) => itemId,
  );
  const result = new Map<number, ObservedGiftBox>();
  for (const ref of boxes) {
    const acquisition = acquisitions.get(ref.itemId);
    if (!acquisition) continue;
    const itemType = tables.uint(main.get(ref.itemId), type);
    const sources = acquisition.flatMap(({ source }) => source ?? []);
    const visitorGift = sources.some((source) => source.kind === "visitorGift");
    if (itemType !== 37 && !(itemType === 6 && visitorGift)) continue;
    assert.ok(!listed.has(ref.itemId) && !result.has(ref.itemId), `重复的礼盒身份 ${ref.itemId}`);
    const pool = randomPools.get(ref.poolId)!;
    result.set(ref.itemId, {
      giftBox: { kind: "random", rewards: readRewards(pool, listed), sources },
      evidence: [
        ref.source,
        ...pool.entries.map((entry) => entry.source),
        ...acquisition.flatMap((record) => record.evidence),
      ],
    });
  }
  // 只补充已收录礼盒的直接上游，嵌套关系本身不扩大收录范围。
  for (const { itemId, poolId, source } of boxes) {
    const parent = main.get(itemId);
    if (!parent || tables.uint(parent, type) !== 37) continue;
    for (const entry of randomPools.get(poolId)!.entries) {
      const box = result.get(entry.itemId);
      if (!box) continue;
      assert.ok(
        entry.policy === 1 && simpleEntry(entry) && entry.quantity && entry.weight,
        `上游礼盒 ${itemId} 的交付条件需复核`,
      );
      box.giftBox.sources.push({ kind: "otherBox", itemId });
      box.evidence.push(fieldSource(parent, [0, type]), source, entry.source);
    }
  }
  return result;
}
