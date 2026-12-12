import assert from "node:assert/strict";
import type { CollectionObservations } from "../extraction/schema.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import {
  creatureSizeRange,
  plainText,
  scaledCreatureSize,
} from "../extraction/source/catalog/model.ts";
import { verifyTreeDrops } from "./tree-drops.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Dataset } from "@loomix/schema/dataset";
import type { Row } from "../extraction/types.ts";
import { profile } from "../profile.ts";

export function verifyListAttributes(
  dataset: Dataset,
  observed: ClientReadRecords,
  tables: Tables,
  seasonLabel: (key: string) => string | null,
) {
  const main = tables.byId(profile.roots.items);
  const items = new Map(dataset.catalog.items.map((item) => [item.id, item]));
  const display = tables.byId(
    profile.roots.ui,
    (row) => tables.string(row, 34),
    new Set(
      dataset.catalog.items.filter((item) => item.kind === "creature").map((item) => item.id),
    ),
  );
  const tags = new Map(dataset.gameplayTags.tags.map((tag) => [tag.internalName, tag.displayName]));
  const tagLabel = (key: string) => tags.get(key) ?? null;
  const proofs = new Map(
    observed.recordProofs.map((proof) => [`${proof.id}:${proof.field}`, proof]),
  );
  for (const record of observed.diagnostics.collection.items) {
    if (record.kind !== "item") continue;
    const check = (
      name: string,
      column: number,
      row: Row,
      actual: string[] | null,
      translate: (key: string) => string | null,
    ) => {
      const keys = (tables.string(row, column) ?? "")
        .split(/[,;，]/)
        .map((key) => key.trim())
        .filter(Boolean);
      const labels = keys.map(translate);
      const expected = labels.length && labels.every(Boolean) ? labels : null;
      const field = `${record.id}:attributes.${name}`;
      const proof = proofs.get(field);
      assert.ok(proof, `Missing list evidence ${field}`);
      assert.deepEqual(actual, expected, field);
      assert.deepEqual(proof.value, expected, field);
      assert.equal(proof.status, expected === null ? "unconfirmed" : "confirmed", field);
      if (expected === null) {
        const reason =
          name === "activeSeasons"
            ? keys.length
              ? "display_key_unresolved"
              : "display_key_not_configured"
            : keys.length
              ? "tag_display_unresolved"
              : "tag_not_configured";
        assert.equal(proof.reason, reason, field);
      }
      assert.deepEqual(
        proof.sources,
        row
          ? [
              {
                file: "prepared/ed.obb",
                table: row.root,
                rowOffset: row.rowOffset,
                fields: [column],
              },
            ]
          : [],
        field,
      );
    };
    if (record.category === "furniture" || record.category === "dressUp") {
      const row = main.get(record.id);
      check("colors", 9, row, record.attributes.colors, tagLabel);
      check("materials", 11, row, record.attributes.materials, tagLabel);
      if (record.category === "dressUp")
        check("styles", 12, row, record.attributes.styles, tagLabel);
    }
    if (record.category === "creatures") {
      check(
        "activeSeasons",
        34,
        display.get(record.id),
        record.attributes.activeSeasons,
        seasonLabel,
      );
      const item = items.get(record.id);
      assert.ok(item?.kind === "creature");
      assert.deepEqual(
        item.activeSeasons?.map(({ label }) => label) ?? null,
        record.attributes.activeSeasons,
        `Published seasons ${record.id}`,
      );
    }
  }
}

export function verifyCollectionFields(catalog: CollectionObservations, tables: Tables) {
  const content = tables.byId(profile.roots.content);
  const creatureScales = tables.byId(profile.roots.creatureScale);
  const requiredFields = new Map<string, unknown>();
  for (const record of catalog.items) {
    const detail = catalog.details.find((entry) => entry.id === record.id);
    assert.ok(detail, `Missing details for ${record.id}`);
    for (const field of [
      "flowerColors",
      "hybridRecipes",
      "treeDrops",
      "creatureSize",
      "creatureGrades",
      "dishEffects",
    ] as const) {
      if (record.kind === "item" && record.category === "creatures" && field === "creatureSize")
        continue;
      requiredFields.set(`item:${record.id}:detail.${field}`, detail[field]);
    }
    if (record.kind !== "item") continue;
    const expect = (field: string, actual: unknown, expected: unknown) => {
      assert.deepEqual(actual, expected, `${record.id}.${field}`);
      requiredFields.set(`item:${record.id}:${field}`, actual);
    };
    if (record.category === "dressUp") continue;
    if (record.category === "plants") {
      verifyTreeDrops(tables, record.id, detail.treeDrops);
    }
    if (record.category === "creatures") {
      const row = content.get(record.id);
      const scale = creatureScales.get(record.id);
      const min = tables.uint(scale, 4);
      const max = tables.uint(scale, 5);
      const multiplier = tables.float(scale, 6);
      const expectedSize =
        min !== null && max !== null && min <= max
          ? scaledCreatureSize(min, max, multiplier)
          : null;
      assert.deepEqual(detail.creatureSize, expectedSize, "Creature size follows table endpoints");
      requiredFields.set(`item:${record.id}:detail.creatureSize`, expectedSize);
      expect(
        "attributes.scientificName",
        record.attributes.scientificName,
        plainText(tables.text(row, 16)),
      );
      assert.deepEqual(
        record.attributes.sizeRange,
        creatureSizeRange(min, max, multiplier),
        `${record.id}.attributes.sizeRange`,
      );
    }
  }
  return { requiredFields };
}
