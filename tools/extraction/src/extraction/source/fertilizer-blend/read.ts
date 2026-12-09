import assert from "node:assert/strict";
import {
  fertilizerEffects,
  parseFertilizerBlend,
  type FertilizerBlend,
  type FertilizerEffect,
} from "@loomix/schema/fertilizer-blend";
import { profile } from "../../../profile.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import type { FieldEvidence } from "../../evidence/domain-schema.ts";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import { splitTags } from "../catalog/model.ts";
import { TAG_SOURCE_FIELDS } from "../catalog/metadata/read.ts";
import type { ClientGameplayTagIndex } from "../gameplay-tags/client.ts";

const roots = {
  growth: 149,
  effects: 228,
  score: 229,
  output: 230,
  time: 231,
  products: 232,
  player: 558,
};
const effectColumns = { yield: 4, vigor: 2, maturity: 3 };
const limitIds = { yield: 178, vigor: 176, maturity: 177 };
const effectKeys = { K: "yield", N: "vigor", P: "maturity" } as const;
const products = {
  PROLIFIC: { effect: "yield", text: 1023450636 },
  SUPERIOR: { effect: "vigor", text: 1023450637 },
  FASTER: { effect: "maturity", text: 1023450638 },
} as const;

export interface FertilizerBlendObservation {
  data: FertilizerBlend;
  proofs: FieldEvidence[];
  unverifiedItemIds: number[];
}

function floatVector(tables: Tables, row: TableRow, field: number): number[] {
  // 向量槽位保存 IEEE 754 浮点位型，按无符号向量读取后再重解释。
  const buffer = Buffer.allocUnsafe(4);
  return (tables.vector(row, field) ?? []).map((bits) => {
    buffer.writeUInt32LE(bits);
    return buffer.readFloatLE();
  });
}

export function readFertilizerBlend(
  tables: Tables,
  tags: ClientGameplayTagIndex,
  availableItemIds: ReadonlySet<number>,
): FertilizerBlendObservation {
  const proofs: FieldEvidence[] = [];
  const list = (root: number, fields: number[]) =>
    tables.rows(root).map((row) => fieldSource(row, fields));
  const itemTagFields = Object.values(TAG_SOURCE_FIELDS);
  const byType = tables.byId(profile.roots.types, (row) =>
    tables.string(row, profile.fields.types.typetag),
  );
  const items = tables.byId(profile.roots.items);
  const requiredTags = new Set<string>();
  const ruleTags = (row: TableRow) =>
    splitTags(tables.string(row, 1)).map((name) => {
      assert.ok(tags.findByName(name), `Unknown fertilizer tag ${name}`);
      requiredTags.add(name);
      return name;
    });
  const scoreRules = tables
    .rows(roots.score)
    .map((row) => ({ row, tags: ruleTags(row), values: floatVector(tables, row, 2) }));
  const effectRules = tables.rows(roots.effects).map((row) => ({
    row,
    tags: ruleTags(row),
    values: {
      yield: floatVector(tables, row, effectColumns.yield),
      vigor: floatVector(tables, row, effectColumns.vigor),
      maturity: floatVector(tables, row, effectColumns.maturity),
    },
  }));
  const ui = tables.byId(profile.roots.ui, (row) => tables.uint(row, profile.fields.ui.quality, 0));
  const tagMemo = new Map<string, string[]>();
  const expand = (name: string) => {
    const cached = tagMemo.get(name);
    if (cached) return cached;
    const tag = tags.findByName(name);
    const ancestors = tag
      ? tags
          .ancestors(tag.id)
          .map((entry) => entry.internalName)
          .filter((entry) => requiredTags.has(entry))
      : [];
    tagMemo.set(name, ancestors);
    return ancestors;
  };
  const ingredients: FertilizerBlend["ingredients"] = [];
  const unverifiedItemIds: number[] = [];
  for (const [itemId, row] of items) {
    if (!itemId) continue;
    const type = byType.get(tables.uint(row, profile.fields.items.type, 0));
    const tagNames = new Set(
      [
        ...itemTagFields.flatMap((field) => splitTags(tables.string(row, field))),
        ...splitTags(tables.string(type, profile.fields.types.typetag)),
      ].flatMap(expand),
    );
    const scores = scoreRules.filter((rule) => rule.tags.some((tag) => tagNames.has(tag)));
    const effects = effectRules.filter((rule) => rule.tags.some((tag) => tagNames.has(tag)));
    if (!scores.length && !effects.length) continue;
    const display = ui.get(itemId);
    // 品质随客户端物品配置 ID 固定。具备同系列不同品质时，仍以各自的物品 ID 展示。
    if (!availableItemIds.has(itemId)) {
      if (display && tables.text(row, profile.fields.items.name)?.trim())
        unverifiedItemIds.push(itemId);
      continue;
    }
    assert.ok(
      display && tables.text(row, profile.fields.items.name)?.trim(),
      `Missing fertilizer ingredient configuration ${itemId}`,
    );
    const rank = tables.uint(display, profile.fields.ui.quality, 0);
    const contribution = (effect: FertilizerEffect) =>
      effects.reduce((sum, rule) => sum + (rule.values[effect][rank] ?? 0), 0);
    ingredients.push({
      itemId,
      variants: [
        {
          rank,
          score: scores.reduce((sum, rule) => sum + (rule.values[rank] ?? 0), 0),
          effects: {
            yield: contribution("yield"),
            vigor: contribution("vigor"),
            maturity: contribution("maturity"),
          },
        },
      ],
    });
    proofs.push({
      entity: { collection: "fertilizerBlend.ingredients", id: itemId },
      fieldPath: "variants",
      status: "confirmed",
      ruleId: "client.fertilizerBlend.contribution",
      reasonCode: null,
      sources: [
        fieldSource(row, [0, profile.fields.items.type, ...itemTagFields]),
        fieldSource(display, [0, profile.fields.ui.quality]),
        ...(type ? [fieldSource(type, [0, profile.fields.types.typetag])] : []),
        ...scores.map((rule) => fieldSource(rule.row, [1, 2])),
        ...effects.map((rule) => fieldSource(rule.row, [1, 2, 3, 4])),
      ],
    });
  }
  const player = tables.byId(roots.player);
  const playerValue = (id: number) => {
    const value = tables.uint(player.get(id), 1);
    assert.ok(value && value > 0, `Missing fertilizer player configuration ${id}`);
    return value;
  };
  const unlockLevels = { yield: 0, vigor: 0, maturity: 0 };
  for (const token of splitTags(tables.string(player.get(229), 2))) {
    const [key, value] = token.split(":");
    assert.ok(key === "K" || key === "N" || key === "P", `Unknown fertilizer unlock ${token}`);
    unlockLevels[effectKeys[key]] = Number(value);
  }
  const effectLimits = {
    yield: playerValue(limitIds.yield),
    vigor: playerValue(limitIds.vigor),
    maturity: playerValue(limitIds.maturity),
  };
  const maxIngredients = playerValue(251);
  const productData = tables.rows(roots.products).map((row) => {
    const key = tables.string(row, 1);
    assert.ok(
      key === "PROLIFIC" || key === "SUPERIOR" || key === "FASTER",
      `Unknown fertilizer effect ${key}`,
    );
    const { effect, text } = products[key];
    const itemId = tables.id(row);
    assert.equal(tables.uint(items.get(itemId), profile.fields.items.name), text);
    const productName = tables.textmap[text]?.nameZh;
    assert.ok(productName, `Missing fertilizer product name ${itemId}`);
    const guideKey = 1861099783;
    const guide = tables.textmap[guideKey]?.nameZh?.replace(/<[^>]*>/g, "");
    const description = guide
      ?.split("\n")
      .find((line) => line.startsWith(`${productName}：`))
      ?.slice(productName.length + 1);
    assert.ok(description, `Missing fertilizer product effect ${itemId}`);
    proofs.push({
      entity: { collection: "fertilizerBlend.products", id: itemId },
      fieldPath: "$",
      status: "confirmed",
      ruleId: "client.fertilizerBlend.product",
      reasonCode: null,
      sources: [fieldSource(row, [0, 1]), textSource(tables, guideKey, productName)],
    });
    return { itemId, effect, description };
  });
  const maxLevel = Math.max(...tables.rows(roots.growth).map((row) => tables.id(row)));
  const levels: FertilizerBlend["levels"] = [];
  for (let level = 1; level <= maxLevel + 1; level++) {
    const output = tables
      .rows(roots.output)
      .filter((row) => tables.uint(row, 1, 0) === level)
      .map((row) => {
        const range = tables.vector(row, 2);
        assert.equal(range?.length, 2, "Invalid fertilizer output range");
        return { scorebar: tables.uint(row, 0, 0), min: range![0]!, max: range![1]! };
      })
      .sort((a, b) => b.scorebar - a.scorebar);
    const time = tables
      .rows(roots.time)
      .filter((row) => tables.uint(row, 0, 0) === level)
      .map((row) => ({ max: tables.uint(row, 1, 0), minutes: tables.uint(row, 2, 0) }))
      .sort((a, b) => a.max - b.max);
    assert.ok(output.length && time.length, `Missing fertilizer tiers for level ${level}`);
    levels.push({ level, displayLevel: Math.min(level, maxLevel), output, time });
  }
  proofs.push({
    entity: { collection: "fertilizerBlend", id: "config" },
    fieldPath: "levels",
    status: "confirmed",
    ruleId: "client.fertilizerBlend.levels",
    reasonCode: null,
    sources: [
      ...list(roots.growth, [0]),
      ...list(roots.output, [0, 1, 2]),
      ...list(roots.time, [0, 1, 2]),
    ],
  });
  for (const [fieldPath, ids] of [
    ["maxIngredients", [251]],
    ["effectLimits", fertilizerEffects.map((effect) => limitIds[effect])],
    ["unlockLevels", [229]],
  ] as const)
    proofs.push({
      entity: { collection: "fertilizerBlend", id: "config" },
      fieldPath,
      status: "confirmed",
      ruleId: "client.fertilizerBlend.player",
      reasonCode: null,
      sources: ids.map((id) => fieldSource(player.get(id)!, id === 229 ? [0, 2] : [0, 1])),
    });
  return {
    data: parseFertilizerBlend({
      maxIngredients,
      effectLimits,
      unlockLevels,
      ingredients: ingredients.sort((a, b) => a.itemId - b.itemId),
      products: productData,
      levels,
    }),
    proofs,
    unverifiedItemIds: unverifiedItemIds.sort((a, b) => a - b),
  };
}
