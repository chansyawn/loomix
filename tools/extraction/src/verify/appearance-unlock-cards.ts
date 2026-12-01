import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../extraction/evidence/table.ts";
import type { ImageBinding, ImageObject } from "../extraction/images/model.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";

export function verifyAppearanceUnlockCards(
  catalog: Catalog,
  tables: Tables,
  evidence: readonly FieldEvidence[],
  bindings: readonly ImageBinding[],
  objects: readonly ImageObject[],
  exclusions: ClientReadRecords["diagnostics"]["appearanceUnlockExclusions"],
) {
  const references = catalog.items.filter((item) => item.kind === "reference");
  const configs = tables.byId(
    profile.appearance.tables.cards,
    undefined,
    new Set(references.map(({ id }) => id)),
  );
  const appearances = new Map(
    catalog.items.filter((item) => item.kind === "appearance").map((item) => [item.id, item]),
  );
  const main = tables.byId(profile.roots.items);
  const excluded = [];
  for (const card of references) {
    const row = configs.get(card.id);
    const target = tables.uint(row, 3);
    const appearance = target ? appearances.get(target) : undefined;
    if (!row || !target || !appearance) {
      assert.equal(card.unlocksAppearanceId, undefined, `Unexpected card relation ${card.id}`);
      assert.equal(card.front, undefined, `Unexpected card face ${card.id}`);
      if (row && target) {
        assert.ok(main.has(target), `Dangling target for card ${card.id}`);
        excluded.push({ id: card.id, targetId: target, rowOffset: row.rowOffset });
      }
      continue;
    }
    assert.equal(card.unlocksAppearanceId, target, `Appearance target for card ${card.id}`);
    verifyFieldSources(evidence, "catalog.items", card.id, "unlocksAppearanceId", [
      uintSource(row, 0, card.id),
      uintSource(row, 3, target),
    ]);
    const displays = tables
      .rows(profile.roots.ui)
      .filter((entry) => [target, card.id].includes(tables.id(entry)));
    const targetRow = displays.find((entry) => tables.id(entry) === target);
    assert.ok(
      appearance.image && targetRow && displays.some((entry) => tables.id(entry) === card.id),
      `Missing foreground for card ${card.id}`,
    );
    for (const display of displays)
      for (const field of [4, 5])
        assert.equal(
          tables.string(display, field),
          tables.string(targetRow, field),
          `Card ${card.id} foreground ${profile.roots.ui}.${field}`,
        );
    const bound = bindings.find((entry) => entry.use === `item:${card.id}:front.background`);
    const sprite = objects.find((entry) => entry.key === bound?.object);
    assert.ok(
      sprite && sprite.assetType === "Sprite" && sprite.resourceName === tables.string(row, 5),
      `Bound card background ${card.id}`,
    );
    assert.deepEqual(
      card.front?.background,
      { variant: "card-background", assetId: sprite.key },
      `Published card face ${card.id}`,
    );
    verifyFieldSources(evidence, "catalog.items", card.id, "front.background", [
      fieldSource(row, [0, 5]),
      { kind: "asset", file: sprite.source, pathId: sprite.pathId },
    ]);
  }
  assert.deepEqual(exclusions, excluded, "Appearance unlock cards outside listed appearances");
}
