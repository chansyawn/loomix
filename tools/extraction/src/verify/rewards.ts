import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { SeasonCalendarSource } from "../extraction/external/season-calendar.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { groupBy } from "../workflow/group-by.ts";
import { plainText } from "../extraction/source/catalog/model.ts";

export function verifyRewards(dataset: Dataset, tables: Tables, calendar: SeasonCalendarSource) {
  const {
    catalog,
    themeSeasons,
    neighbors: { neighbors },
  } = dataset;
  const groups = groupBy(tables.rows(575), (row) => tables.id(row));
  const amounts = (groupId: number) => {
    const entries = groups.get(groupId);
    assert.ok(entries?.length, `奖组不存在 ${groupId}`);
    return entries.map((row) => {
      assert.deepEqual(
        [1, 3, 5].map((field) => tables.uint(row, field, 0)),
        [1, 0, 10000],
      );
      return { itemId: tables.uint(row, 2), quantity: tables.uint(row, 4) };
    });
  };
  const content = tables.byId(96);
  for (const collection of catalog.collections)
    assert.deepEqual(
      collection.completionRewards,
      amounts(tables.uint(content.get(collection.id), 12, 0)),
      `集齐奖励 ${collection.id}`,
    );
  const categoryRows = tables.byId(103);
  assert.equal(catalog.categoryRewards.length, categoryRows.size);
  for (const tier of catalog.categoryRewards) {
    const row = categoryRows.get(tier.id);
    assert.equal(tier.threshold, tables.uint(row, 2));
    assert.deepEqual(tier.rewards, amounts(tables.uint(row, 3, 0)));
  }
  const tiers = tables.byId(698);
  const gifts = tables.byId(511);
  const itemRows = tables.byId(327);
  const outfitGroups = [...groups.values()].filter((rows) =>
    rows.some(
      (row) =>
        tables.uint(row, 1) === 1 && tables.uint(itemRows.get(tables.uint(row, 2)), 2) === 20,
    ),
  );
  const recipes = tables.byId(125);
  assert.equal(neighbors.flatMap((n) => n.keepsakes).length, tiers.size, "友邻纪念礼记录覆盖");
  for (const neighbor of neighbors) {
    const gift = gifts.get(neighbor.id);
    const exclusive = neighbor.exclusiveRewards;
    const recipeId = exclusive?.recipeItemId ?? null;
    assert.equal(recipeId, tables.uint(gift, 2), `专属秘方 ${neighbor.id}`);
    if (recipeId) assert.equal(tables.uint(recipes.get(recipeId), 44), neighbor.id);
    const outfit = tables.uint(gift, 1);
    const clothing = new Set<number>();
    if (outfit) {
      clothing.add(outfit);
      for (const rows of outfitGroups) {
        if (!rows.some((row) => tables.uint(row, 1) === 1 && tables.uint(row, 2) === outfit))
          continue;
        for (const row of rows) {
          const itemId = tables.uint(row, 2, 0);
          if (tables.uint(row, 1) !== 1 || tables.uint(itemRows.get(itemId), 2) !== 20) continue;
          assert.ok(!tables.uint(row, 3) && tables.uint(row, 5) === 10000);
          clothing.add(itemId);
        }
      }
    }
    assert.deepEqual(
      exclusive?.clothingItemIds ?? [],
      [...clothing],
      `挚友服及同组配饰 ${neighbor.id}`,
    );
    for (const entry of neighbor.keepsakes) {
      const row = tiers.get(entry.id);
      assert.deepEqual(
        [
          neighbor.id,
          entry.rank,
          Number(entry.requiresPass),
          entry.cost.itemId,
          entry.cost.quantity,
          entry.repeatCost?.itemId ?? 0,
          entry.repeatCost?.quantity ?? 0,
          entry.reward.itemId,
          entry.reward.quantity,
        ],
        Array.from({ length: 9 }, (_, i) => tables.uint(row, i + 1, 0)),
        `纪念礼 ${entry.id}`,
      );
    }
  }
  const seasons = tables.byId(693);
  assert.equal(themeSeasons.length, seasons.size);
  for (const season of themeSeasons) {
    const row = seasons.get(season.id);
    assert.equal(season.eventId, tables.uint(row, 1));
    const announcement = calendar.seasons.find((entry) => entry.id === season.id);
    if (announcement) assert.equal(announcement.eventId, season.eventId);
    assert.deepEqual(season.calendar, announcement?.calendar ?? null);
    assert.deepEqual(season.limitedTitleIds, announcement?.limitedTitleIds ?? []);
    assert.equal(season.endReturnItemId, announcement?.endReturnItemId ?? null);
    assert.deepEqual(season.postSeasonInvitation, announcement?.postSeasonInvitation ?? null);
    const quest = (key?: number) => (key ? plainText(tables.textmap[key]?.nameZh) : null);
    assert.equal(season.entryQuest, quest(announcement?.entryQuestTextId));
    assert.equal(season.storyQuest, quest(announcement?.storyQuestTextId));
    assert.deepEqual(season.neighborIds, tables.string(row, 5)?.split(",").map(Number));
    assert.deepEqual(
      [season.currencyItemId, season.bellItemId, season.regionId],
      [16, 17, 18].map((field) => tables.uint(row, field)),
    );
    const linked = tables
      .rows(96)
      .filter((entry) => tables.uint(entry, 24) === season.eventId)
      .map((entry) => tables.id(entry));
    assert.deepEqual(new Set([...season.creatureIds, ...season.collectionIds]), new Set(linked));
    const milestones = tables.rows(101).filter((entry) => tables.uint(entry, 1) === season.id);
    assert.deepEqual(
      season.milestones,
      milestones
        .map((entry) => ({
          id: tables.id(entry),
          threshold: tables.uint(entry, 2, 0),
          rewards: amounts(tables.uint(entry, 3, 0)),
        }))
        .sort((a, b) => a.threshold - b.threshold),
    );
    assert.deepEqual(
      season.wonderKeepsakes,
      tables
        .rows(696)
        .filter((entry) => tables.uint(entry, 1) === season.id)
        .map((entry) => ({
          id: tables.id(entry),
          cost: { itemId: tables.uint(entry, 3), quantity: tables.uint(entry, 4) },
          reward: { itemId: tables.uint(entry, 5), quantity: tables.uint(entry, 6) },
        })),
    );
    assert.equal(season.volumes.map((volume) => volume.id).join(","), tables.string(row, 21));
    for (const volume of season.volumes) {
      const source = tables.byId(699).get(volume.id);
      assert.equal(volume.name, plainText(tables.text(source, 1)));
      assert.equal(
        volume.chapters.map((chapter) => chapter.id).join(","),
        tables.string(source, 3),
      );
      for (const chapter of volume.chapters) {
        const original = tables.byId(700).get(chapter.id);
        assert.equal(chapter.name, plainText(tables.text(original, 4)));
        assert.equal(chapter.summary, plainText(tables.text(original, 5)));
        assert.ok(chapter.cover);
      }
    }
  }
  const fruits = catalog.items.filter((item) => item.kind === "lucaFruit");
  for (const fruit of fruits) {
    const row = tables.byId(369).get(fruit.id);
    assert.ok(fruit.image && fruit.preview);
    assert.equal(fruit.description, plainText(tables.text(row, 5)));
    assert.equal(fruit.sourceHint, plainText(tables.key(tables.string(row, 11))));
    assert.equal(fruit.neighborId, tables.uint(row, 15) === 1 ? tables.uint(row, 8) : null);
  }
  if (dataset.source.dataRevision === 1885934) verifyLaunchRewards(dataset);
}

function verifyLaunchRewards({ catalog, themeSeasons, neighbors: { neighbors } }: Dataset) {
  const fruits = catalog.items.filter((item) => item.kind === "lucaFruit");
  // 国服公测版回归样本。版本更新后依照新证据重设数量，避免用固定数量决定准入。
  assert.equal(fruits.length, 19);
  assert.deepEqual(
    Object.fromEntries(
      Array.from(
        groupBy(fruits, (fruit) => fruit.source),
        ([key, values]) => [key, values.length],
      ),
    ),
    {
      neighbor: 10,
      tree: 6,
      galaxy: 2,
      wonder: 1,
    },
  );
  assert.deepEqual(
    Object.fromEntries(
      Array.from(
        groupBy(catalog.collections, (entry) => entry.memberKind),
        ([key, values]) => [key, values.length],
      ),
    ),
    {
      creature: 27,
      plant: 31,
      dish: 10,
      furniture: 44,
      clothing: 43,
    },
  );
  assert.equal(catalog.collections.length, 155);
  assert.equal(catalog.categoryRewards.length, 46);
  assert.equal(new Set(catalog.categoryRewards.map((tier) => tier.category)).size, 8);
  assert.equal(
    catalog.collections.filter((c) => c.completionRewards.some((r) => r.itemId === 200005)).length,
    54,
  );
  assert.equal(
    catalog.categoryRewards.filter((t) => t.rewards.some((r) => r.itemId === 200005)).length,
    37,
  );
  assert.equal(
    catalog.purchaseOffers.filter(
      (offer) => offer.shopId === "giftarium" && offer.currencyItemId === 200005,
    ).length,
    16,
  );
  assert.deepEqual(catalog.collections.find((c) => c.id === 95113)?.completionRewards, [
    { itemId: 2590, quantity: 1 },
  ]);
  assert.ok(
    catalog.categoryRewards.some(
      (tier) =>
        tier.category === "aquatic" &&
        tier.threshold === 100 &&
        tier.rewards.some((r) => r.itemId === 21501),
    ),
  );
  const ordinary = neighbors.filter((neighbor) =>
    neighbor.keepsakes.some((entry) => entry.cost.itemId === 200025),
  );
  assert.equal(ordinary.length, 7);
  for (const neighbor of ordinary) {
    assert.equal(neighbor.keepsakes.length, 11);
    assert.ok(
      neighbor.keepsakes.every((entry) => !entry.requiresPass && entry.cost.itemId === 200025),
    );
    const tiers = new Map(neighbor.keepsakes.map((entry) => [entry.rank, entry]));
    assert.equal(tiers.get(1)?.cost.quantity, neighbor.id === 1010 ? 1 : 8);
    for (const [rank, first, repeat] of [
      [2, 32, 16],
      [7, 48, 24],
    ] as const) {
      assert.equal(tiers.get(rank)?.cost.quantity, first);
      assert.equal(tiers.get(rank)?.repeatCost?.quantity, repeat);
    }
  }
  assert.equal(neighbors.find((neighbor) => neighbor.id === 1015)?.keepsakes.length, 0);
  const exclusive = neighbors.flatMap((n) => n.exclusiveRewards ?? []);
  assert.equal(exclusive.flatMap((r) => r.titleIds).length, 22);
  assert.equal(exclusive.flatMap((r) => r.clothingItemIds).length, 11);
  assert.deepEqual(
    neighbors.find((neighbor) => neighbor.id === 1011)?.exclusiveRewards?.clothingItemIds,
    [60430, 61419],
    "多杰朗的挚友服与同组配饰",
  );
  assert.equal(exclusive.filter((r) => r.recipeItemId).length, 10);
  const sets = new Set(exclusive.flatMap((r) => r.furnitureCollectionId ?? []));
  const products = new Set(
    catalog.collections.filter((c) => sets.has(c.id)).flatMap((c) => c.memberIds ?? []),
  );
  const cards = catalog.items
    .filter((item) => item.kind === "inspoCard")
    .filter((item) => products.has(item.craftingRecipe.productItemId));
  assert.equal(sets.size, 10);
  assert.equal(products.size, 80);
  assert.equal(cards.length, 80);
  assert.equal(
    cards.filter((card) => card.acquisitionHints?.some(({ label }) => label?.includes("友邻事件")))
      .length,
    69,
  );
  assert.equal(
    cards.filter((card) => card.acquisitionHints?.some(({ label }) => label?.includes("装修备忘")))
      .length,
    10,
  );
  assert.deepEqual(
    cards.filter((card) => !card.acquisitionHints).map((card) => card.id),
    [112594],
  );
  const snowfall = themeSeasons.find((season) => season.id === 1);
  assert.ok(snowfall?.calendar);
  assert.deepEqual(snowfall.limitedTitleIds, [70054, 70055]);
  assert.equal(snowfall.entryQuest, "初次星海旅行");
  assert.equal(snowfall.storyQuest, "崭新的星球站点");
  assert.deepEqual(snowfall.postSeasonInvitation, { encounters: 2, bondLevel: 2 });
  assert.equal(catalog.items.find((item) => item.id === snowfall.endReturnItemId)?.name, "足迹");
  assert.deepEqual(
    snowfall.milestones.map((tier) => tier.threshold),
    [5, 15, 25, 35, 48],
  );
  assert.deepEqual(
    snowfall.milestones
      .flatMap((tier) => tier.rewards)
      .map(({ itemId, quantity }) => [itemId, quantity]),
    [
      [200005, 5],
      [200005, 10],
      [200005, 15],
      [200005, 20],
      [2534, 1],
      [70054, 1],
      [70055, 1],
    ],
  );
  assert.deepEqual(snowfall.dailyPassRewards, [{ itemId: 200008, quantity: 1 }]);
  assert.deepEqual(
    snowfall.wonderPassRewards.map(({ itemId, quantity }) => [itemId, quantity]),
    [
      [200010, 300],
      [200008, 30],
      [70301, 1],
    ],
  );
  assert.equal(snowfall.creatureIds.length, 48);
  for (const id of snowfall.collectionIds) {
    const series = catalog.collections.find((c) => c.id === id);
    assert.equal(series?.memberIds?.length, 12);
    assert.deepEqual(series?.completionRewards, [{ itemId: 200005, quantity: 15 }]);
  }
  assert.deepEqual(new Set(snowfall.neighborIds), new Set([12, 1008, 1019]));
  for (const id of snowfall.neighborIds) {
    const rows = neighbors.find((entry) => entry.id === id)!.keepsakes;
    assert.equal(rows.length, 23);
    assert.ok(rows.every((row) => row.cost.itemId === 200008));
    assert.equal(
      rows.filter((row) => row.requiresPass && row.rank <= 11 && !row.cost.quantity).length,
      11,
    );
    const bell = rows.find((row) => row.rank === 12);
    assert.ok(bell?.requiresPass);
    assert.equal(bell.cost.quantity, 13);
    assert.deepEqual(bell.reward, { itemId: 200009, quantity: 1 });
    if (id === 12) {
      const fourth = rows.find((row) => row.requiresPass && row.rank === 4);
      assert.equal(fourth?.reward.itemId, 2229);
      assert.equal(fourth?.repeatCost?.quantity, 5);
    }
  }
  assert.equal(snowfall.collectionIds.length, 4);
  assert.equal(snowfall.wonderKeepsakes.length, 3);
  assert.ok(
    snowfall.wonderKeepsakes.every(
      (entry) => entry.cost.itemId === 200009 && entry.cost.quantity === 1,
    ),
  );
  assert.equal(snowfall.volumes.flatMap((v) => v.chapters).length, 6);
  assert.ok(!catalog.items.some((item) => item.id === 45000 && item.kind !== "reference"));
}
