import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../extraction/evidence/table.ts";
import type { ImageBinding, ImageObject } from "../extraction/images/model.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";
import type { IndexedAsset } from "../extraction/types.ts";
import { plainText } from "../extraction/source/catalog/model.ts";
import { groupBy } from "../workflow/group-by.ts";

export function verifyAppearanceUnlockCards(
  catalog: Catalog,
  tables: Tables,
  evidence: readonly FieldProvenance[],
  bindings: readonly ImageBinding[],
  objects: readonly ImageObject[],
  diagnostics: ClientReadRecords["diagnostics"]["appearanceUnlockDiagnostics"],
  assets: readonly IndexedAsset[],
) {
  const cards = new Map(
    catalog.items
      .filter((item) => item.kind === "appearanceUnlockCard")
      .map((card) => [card.id, card]),
  );
  const appearances = new Map(
    catalog.items.filter((item) => item.kind === "appearance").map((item) => [item.id, item]),
  );
  const main = tables.byId(profile.roots.items);
  const expectedDiagnostics: typeof diagnostics = [];
  const admitted: number[] = [];
  const displayRows = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const sprites = assets.filter(
    (asset) => asset.Type === "Sprite" && asset.Container === profile.appearance.spriteAtlas,
  );
  for (const row of tables.rows(profile.appearance.tables.cards)) {
    const id = tables.id(row);
    const identity = main.get(id);
    if (!identity || tables.uint(identity, 2) !== profile.appearance.cardType) continue;
    const target = tables.uint(row, 3);
    const appearance = target ? appearances.get(target) : undefined;
    const note = (reason: (typeof diagnostics)[number]["reason"]) =>
      expectedDiagnostics.push({ id, targetId: target, rowOffset: row.rowOffset, reason });
    if (!target || !main.has(target)) {
      note("missing_target");
      continue;
    }
    if (!appearance) {
      note("outside_appearances");
      continue;
    }
    assert.notEqual(id, target, "Card and appearance identities are distinct");
    const name = plainText(tables.text(identity, 1));
    if (!name) {
      note("unresolved_card_name");
      continue;
    }
    admitted.push(id);
    const card = cards.get(id);
    assert.ok(card, `Missing admitted appearance unlock card ${id}`);
    assert.equal(card.name, name, `Appearance card name ${id}`);
    assert.equal(card.unlocksAppearanceId, target, `Appearance target for card ${id}`);
    assert.equal(card.image, null, `Appearance card ${id} uses its target icon`);
    const relation = [uintSource(row, 0, id), uintSource(row, 3, target)];
    verifyFieldSources(evidence, "catalog.items", id, "unlocksAppearanceId", relation);
    verifyFieldSources(
      evidence,
      "catalog.items",
      id,
      "image",
      relation,
      "absent",
      "appearance_card_uses_target_icon",
    );
    verifyFieldSources(evidence, "catalog.items", id, "kind", [
      fieldSource(identity, [0, 2]),
      ...relation,
    ]);
    const cardRows = displayRows.get(id) ?? [];
    const targetRows = displayRows.get(target) ?? [];
    const hasForeground = [4, 5].some((field) => {
      const icon = tables.string(cardRows[0], field);
      return (
        icon && !/^uisprite\/load\/item\/cloud(?:\.png)?$/i.test(icon.trim().replaceAll("\\", "/"))
      );
    });
    const matching =
      appearance.image &&
      [4, 5].every((field) =>
        [...cardRows, ...targetRows].every(
          (display) => tables.string(display, field) === tables.string(targetRows[0], field),
        ),
      );
    const background = tables.string(row, 5);
    const matches = sprites.filter((sprite) => sprite.Name === background);
    const persistent = matches.filter(({ Source }) => Source.includes("/Persistent/"));
    const candidates = persistent.length ? persistent : matches;
    const bound = bindings.find((entry) => entry.use === `item:${id}:front.background`);
    if (
      !hasForeground ||
      !matching ||
      new Set(candidates.map((asset) => `${asset.Source}:${asset.PathID}`)).size !== 1
    ) {
      const reason = !hasForeground
        ? "foreground_placeholder"
        : !matching
          ? "foreground_mismatch"
          : "background_unresolved";
      note(reason);
      assert.equal(card.front, null, `Unverified card face ${id}`);
      assert.equal(bound, undefined, `Unexpected card face binding ${id}`);
      verifyFieldSources(
        evidence,
        "catalog.items",
        id,
        "front",
        [
          fieldSource(row, [0, 3, 5]),
          ...[...cardRows, ...targetRows].map((display) => fieldSource(display, [0, 4, 5])),
        ],
        "unresolved",
        reason,
      );
      continue;
    }
    const sprite = objects.find((entry) => entry.key === bound?.object);
    assert.ok(
      sprite &&
        sprite.assetType === "Sprite" &&
        sprite.resourceName === background &&
        sprite.source === candidates[0]!.Source &&
        sprite.pathId === candidates[0]!.PathID,
      `Bound card background ${id}`,
    );
    assert.deepEqual(
      card.front?.background,
      { variant: "card-background", assetId: sprite.key },
      `Published card face ${id}`,
    );
    verifyFieldSources(evidence, "catalog.items", card.id, "front.background", [
      fieldSource(row, [0, 5]),
      { kind: "asset", file: sprite.source, pathId: sprite.pathId },
    ]);
  }
  assert.deepEqual(
    [...cards.keys()].sort((a, b) => a - b),
    admitted.sort((a, b) => a - b),
  );
  assert.deepEqual(diagnostics, expectedDiagnostics, "Appearance unlock card diagnostics");
  return admitted;
}
