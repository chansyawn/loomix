import { expect, onTestFinished, test } from "vite-plus/test";
import type { Catalog } from "@loomix/schema/catalog";
import { validateCatalog } from "@loomix/schema/catalog";
import type { FieldEvidence } from "../../evidence/domain-schema.ts";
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
function setup() {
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
      config(8, 20),
      config(8, 20),
    ],
    327: [[20], [21]],
    334: [display(1), display(2), display(20), display(7, "Other")],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const read = (ids: number[], assets = [builtin, sprite]) => {
    const images = imageCollector(
      assets,
      new Map([
        [sprite.Source, "a".repeat(64)],
        [builtin.Source, "b".repeat(64)],
      ]),
    );
    const result = readAppearanceUnlockCards(
      { tables, main: tables.byId(327) },
      ids.map(reference),
      new Set([20]),
      assets,
      images,
    );
    return { ...result, images };
  };
  return { tables, read };
}

test("仅组装已有引用的卡，核验双层素材、正式目标和逐字段依据", () => {
  const { tables, read } = setup();
  const { items, exclusions, proofs, images } = read([1, 2, 3, 4]);
  const object = images.objects[0]!;
  expect(object.source).toBe(sprite.Source);
  expect(
    new Set(images.needs.flatMap((need) => need.candidates.map((candidate) => candidate.object))),
  ).toEqual(new Set([object.key]));
  expect(exclusions).toMatchObject([{ id: 4, targetId: 21 }]);
  const catalog = assembleCatalog(
    {
      items: [
        ...items,
        {
          kind: "appearance",
          id: 20,
          name: "外观",
          image: { use: "foreground" },
          description: null,
          category: null,
          tagIds: [],
          quality: null,
        },
      ],
      collections: [],
      inspoBoxes: [],
      purchaseOffers: [],
      shops: [],
    },
    (use) =>
      use === "foreground"
        ? { variant: "icon", assetId: "icon" }
        : { variant: "card-background", assetId: object.key },
    [],
    [1, 2, 3, 4],
    () => null,
  );
  expect(validateCatalog(catalog)).toEqual([]);
  expect(catalog.items.map((item) => item.id)).toEqual([1, 2, 3, 4, 20]);
  const fields: FieldEvidence[] = proofs.map(({ id, field, ...proof }) => ({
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
    verifyAppearanceUnlockCards(data, tables, fields, bindings, images.objects, exclusions);
  verify();
  const card = catalog.items[0]!;
  if (card.kind !== "reference") throw new Error("Expected reference card");
  expect(card.image).toBeNull();
  expect(card.unlocksAppearanceId).toBe(20);
  const replace = (item: typeof card): Catalog => ({
    ...catalog,
    items: [item, ...catalog.items.slice(1)],
  });
  expect(() => verify(replace(reference(1)))).toThrow(/Appearance target/);
  expect(() => verify(replace({ ...card, unlocksAppearanceId: 21 }))).toThrow(/Appearance target/);
  expect(validateCatalog(replace({ ...card, front: undefined }))).not.toEqual([]);
  expect(validateCatalog(replace({ ...card, unlocksAppearanceId: 2 }))).not.toEqual([]);
  expect(validateCatalog(replace({ ...card, unlocksAppearanceId: 99 }))).not.toEqual([]);
  expect(() =>
    verify(
      replace({ ...card, front: { background: { variant: "card-background", assetId: "wrong" } } }),
    ),
  ).toThrow(/Published card face/);
  fields[0]!.sources = [fieldSource(tables.byId(116, undefined, new Set([1])).get(1)!, [0, 3])];
  expect(() => verify()).toThrow(/field evidence sources/);
});

test("拒绝悬空、前景配置不符、生效层重名和卡底缺失", () => {
  const { read } = setup();
  expect(() => read([5])).toThrow(/Dangling/);
  expect(() => read([7])).toThrow(/334\.4\/5/);
  expect(() => read([8])).toThrow(/duplicate/);
  expect(() => read([1], [sprite, { ...sprite, PathID: "12" }])).toThrow(/ambiguous/);
  expect(() => read([1], [])).toThrow(/116\.5/);
});
