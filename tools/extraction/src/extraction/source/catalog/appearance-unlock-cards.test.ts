import { expect, onTestFinished, test } from "vite-plus/test";
import type { Catalog } from "@loomix/schema/catalog";
import { validateCatalog } from "@loomix/schema/catalog";
import type { FieldProvenance } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import { profile } from "../../../profile.ts";
import { assembleCatalog } from "../../assemble/catalog.ts";
import { verifyAppearanceUnlockCards } from "../../../verify/appearance-unlock-cards.ts";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { imageCollector } from "../images.ts";
import { readAppearanceUnlockCards } from "./appearance-unlock-cards.ts";
import { reference } from "../../../../../../packages/schema/tests/fixture.ts";

const sprite = {
  Container: profile.appearance.spriteAtlas,
  Name: "CardBase",
  Type: "Sprite",
  PathID: "11",
  Source: "Client/Persistent/cards.blk",
};
const builtin = { ...sprite, Source: "Client/StreamingAssets/cards.blk" };
const appearance = {
  kind: "appearance" as const,
  id: 20,
  name: "外观",
  image: { use: "foreground" },
  description: null,
  category: null,
  tagIds: [],
  rarity: null,
};
function setup(duplicate = false) {
  const config = (id: number, target: number | null) => [id, null, null, target, null, "CardBase"];
  const display = (id: number, small = "Small") => [id, null, null, null, small, "Large"];
  const fixture = createFixture({
    116: [
      config(1, 20),
      config(2, 20),
      config(3, null),
      config(4, 21),
      config(5, 22),
      config(6, 20),
      config(7, 20),
      ...(duplicate ? [config(8, 20), config(8, 20)] : []),
    ],
    327: [...[1, 2, 3, 4, 5, 7].map((id) => [id, { text: "解锁卡" }, 6]), [20], [21]],
    334: [display(1), display(2), display(20), display(7, "Other")],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const read = (assets = [builtin, sprite]) => {
    const images = imageCollector(
      assets,
      new Map([
        [sprite.Source, "a".repeat(64)],
        [builtin.Source, "b".repeat(64)],
      ]),
    );
    const result = readAppearanceUnlockCards(
      { tables, main: tables.byId(327) },
      [appearance],
      assets,
      images,
      () => [],
    );
    return { ...result, images };
  };
  return { tables, read };
}

test("按同 ID 卡片配置准入并核验双层素材、正式目标和逐字段来源", () => {
  const { tables, read } = setup();
  const { items, diagnostics, proofs, images } = read();
  const object = images.objects[0]!;
  expect(object.source).toBe(sprite.Source);
  expect(
    new Set(images.needs.flatMap((need) => need.candidates.map((candidate) => candidate.object))),
  ).toEqual(new Set([object.key]));
  expect(diagnostics).toMatchObject([
    { id: 3, reason: "missing_target" },
    { id: 4, reason: "outside_appearances" },
    { id: 5, reason: "missing_target" },
    { id: 7, reason: "foreground_mismatch" },
  ]);
  const catalog = assembleCatalog(
    {
      items: [...items, appearance, reference(4)],
      collections: [],
      inspoBoxes: [],
      hangoutGames: [],
      gathering: [],
      purchaseOffers: [],
      sellPrices: [],
      cookingMastery: [],
      shops: [],
    },
    { data: [], collections: [], neighbors: [], displays: [], categoryRewards: [], proofs: [] },
    (use) =>
      use === "foreground"
        ? { variant: "icon", assetId: "icon" }
        : { variant: "card-background", assetId: object.key },
    [],
    [4],
    () => null,
  );
  expect(validateCatalog(catalog)).toEqual([]);
  expect(catalog.items.map((item) => item.id)).toEqual([1, 2, 4, 7, 20]);
  expect(catalog.items.find((item) => item.id === 7)).toMatchObject({
    kind: "appearanceUnlockCard",
    front: null,
  });
  const fields: FieldProvenance[] = proofs.map(({ id, field, ...proof }) => ({
    ...proof,
    entity: { collection: "catalog.items", id },
    fieldPath: field,
  }));
  const bindings = images.needs.map((need) => {
    fields.push({
      entity: { collection: "catalog.items", id: need.owner.id },
      fieldPath: "front.background",
      status: "confirmed",
      ruleId: "image",
      reasonCode: null,
      sources: [...need.sources, { kind: "asset", file: sprite.Source, pathId: sprite.PathID }],
    });
    return { use: need.id, object: object.key, reason: null };
  });
  const verify = (data: Catalog = catalog) =>
    verifyAppearanceUnlockCards(data, tables, fields, bindings, images.objects, diagnostics, [
      builtin,
      sprite,
    ]);
  verify();
  const card = catalog.items[0]!;
  if (card.kind !== "appearanceUnlockCard") throw new Error("Expected appearance unlock card");
  expect(card.image).toBeNull();
  expect(card.unlocksAppearanceId).toBe(20);
  const replace = (item: Catalog["items"][number]): Catalog => ({
    ...catalog,
    items: [item, ...catalog.items.slice(1)],
  });
  expect(() => verify(replace(reference(1)))).toThrow(/Missing admitted/);
  expect(() => verify(replace({ ...card, unlocksAppearanceId: 21 }))).toThrow(/Appearance target/);
  expect(validateCatalog(replace({ ...card, unlocksAppearanceId: 2 }))).not.toEqual([]);
  expect(validateCatalog(replace({ ...card, unlocksAppearanceId: 99 }))).not.toEqual([]);
  expect(() =>
    verify(
      replace({ ...card, front: { background: { variant: "card-background", assetId: "wrong" } } }),
    ),
  ).toThrow(/Published card face/);
  fields.find(
    (entry) => entry.entity.id === 1 && entry.fieldPath === "unlocksAppearanceId",
  )!.sources = [fieldSource(tables.byId(116).get(1)!, [0, 3])];
  expect(() => verify()).toThrow(/field provenance sources/);
});

test("卡底缺失或生效层歧义时保留物品身份和解锁目标", () => {
  const { read } = setup();
  for (const assets of [[sprite, { ...sprite, PathID: "12" }], []]) {
    const { items, diagnostics } = read(assets);
    expect(items[0]).toMatchObject({ id: 1, unlocksAppearanceId: 20, front: null });
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ id: 1, reason: "background_unresolved" }),
    );
  }
});

test("拒绝重复外观卡配置", () => {
  expect(() => setup(true).read()).toThrow(/duplicate/);
});
