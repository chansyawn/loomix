import assert from "node:assert/strict";
import type { Catalog, GiftBoxSource } from "@loomix/schema/catalog";
import type { EvidenceSource, FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

// 报价、店页、随机池和玩法引用已分别与冻结表核对。按开盒物品反查，独立核验交付方向。
export function verifyGiftBoxes(
  catalog: Catalog,
  { randomPools, diagnostics }: ClientReadRecords,
  tables: Tables,
  evidence: readonly FieldEvidence[],
) {
  const main = tables.byId(profile.roots.items);
  const pools = new Map(randomPools.pools.map(({ id, entries }) => [id, entries]));
  const open = randomPools.references.filter((ref) => ref.kind === "randomBox");
  const hangouts = randomPools.references.filter((ref) => ref.kind === "hangout");
  const visitors = tables.rows(profile.roots.visitorGifts);
  const verified = new Map<number, EvidenceSource[]>();
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const deliveries = new Map(
    evidence
      .filter(
        (proof) =>
          proof.entity.collection === "catalog.purchaseOffers" &&
          proof.fieldPath === "deliveredItemId",
      )
      .map((proof) => [proof.entity.id, proof.sources]),
  );

  for (const { itemId: id, poolId, source } of open) {
    const row = main.get(id)!;
    const type = tables.uint(row, 2);
    const gifts = visitors.filter((gift) => tables.uint(gift, 1) === id);
    if (type !== 37 && !(type === 6 && gifts.length)) continue;
    const sources: GiftBoxSource[] = [];
    const proof: EvidenceSource[] = [];
    for (const offer of catalog.purchaseOffers)
      if (offer.deliveredItemId === id) proof.push(...deliveries.get(offer.id)!);
    for (const goods of diagnostics.purchases.rows) {
      if (goods.itemId !== id) continue;
      for (const outcome of goods.outcomes) {
        if (outcome.reason !== "currency_unconfirmed") continue;
        const { shopId } = outcome;
        assert.ok(shopId);
        const pages = diagnostics.purchases.entrances.filter(
          (page) => page.groupId === goods.groupId && page.shopId === shopId,
        );
        assert.ok(pages.length);
        sources.push({ kind: "shop", shopId });
        proof.push(goods.source, ...pages.flatMap((page) => page.sources));
      }
    }
    for (const win of hangouts) {
      if (win.outcome !== "win") continue;
      const reward = pools.get(win.poolId)!.find((entry) => entry.itemId === id);
      if (!reward) continue;
      assert.equal(reward.policy, 1);
      sources.push({ kind: "hangoutWin", activity: win.activity });
      proof.push(win.source, reward.source);
    }
    for (const gift of randomPools.treasureGifts) {
      if (gift.itemId !== id) continue;
      sources.push({ kind: "hangoutTreasure" });
      proof.push(gift.source);
    }
    for (const gift of gifts) {
      const itemId = tables.id(gift);
      const sent = main.get(itemId)!;
      assert.ok(
        tables
          .string(sent, 6)
          ?.split(/[,;，]/)
          .includes("可赠送礼物"),
      );
      assert.ok(
        tables
          .string(row, 6)
          ?.split(/[,;，]/)
          .includes("可开启礼物"),
      );
      sources.push({ kind: "visitorGift", itemId });
      proof.push(fieldSource(gift, [0, 1]), fieldSource(sent, [0, 6]), fieldSource(row, [0, 6]));
    }
    if (!proof.length) continue;
    for (const parent of open) {
      const parentRow = main.get(parent.itemId)!;
      if (tables.uint(parentRow, 2) !== 37) continue;
      for (const entry of pools.get(parent.poolId)!) {
        if (entry.itemId !== id) continue;
        assert.equal(entry.policy, 1);
        sources.push({ kind: "otherBox", itemId: parent.itemId });
        proof.push(fieldSource(parentRow, [0, 2]), parent.source, entry.source);
      }
    }
    proof.push(source);
    const rewards = pools.get(poolId)!.map((entry) => {
      const { policy, itemId, quantity, weight, source, label: _label, ...conditions } = entry;
      assert.ok(
        policy === 2 && quantity && weight && Object.values(conditions).every((v) => v === null),
        `礼盒 ${id} 的奖励规则已变化`,
      );
      proof.push(source);
      return { itemId, quantity, weight };
    });
    const item = items.get(id);
    assert.ok(item?.kind === "utilityItem", `缺少正式礼盒 ${id}`);
    assert.deepEqual(item.giftBox, { kind: "random", rewards, sources }, `礼盒 ${id} 的奖励与来源`);
    verifyFieldSources(evidence, "catalog.items", id, "giftBox", proof);
    verified.set(id, proof);
  }
  assert.deepEqual(
    new Set(
      catalog.items
        .filter((item) => item.kind === "utilityItem" && item.giftBox)
        .map(({ id }) => id),
    ),
    new Set(verified.keys()),
    "正式礼盒范围",
  );
  return verified;
}
