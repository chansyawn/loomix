import assert from "node:assert/strict";
import path from "node:path";
import type { Dataset } from "@loomix/schema/dataset";
import type { IngredientExpression, RecipeSlot } from "@loomix/schema/catalog";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { hashTextKey } from "../extraction/source/decode/tables.ts";
import type { EvidenceSource, FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { BinDataAsset } from "../extraction/types.ts";
import { parseCreatureDisplay, parseTagBinData } from "../extraction/source/decode/bindata.ts";
import { verifyListAttributes } from "./collection-fields.ts";
import { readJson } from "../workflow/json.ts";
import type { SupplementalAdmissions } from "../extraction/source/catalog/admissions.ts";
import { verifyAppearanceAdmissions } from "./appearance.ts";
import { verifyHarvestablePlants } from "./harvestable-plants.ts";
import { verifyFlowerStages } from "./flower-stages.ts";
import { verifyCookingItems } from "./cooking.ts";
import { verifyUtilityItems } from "./utility-items.ts";
import { verifyGiftBoxes } from "./gift-boxes.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import { verifyFieldSources } from "./evidence.ts";
import { profile } from "../profile.ts";

const text = (value: string | null) =>
  value
    ?.replace(/<[^>]*>/g, "")
    .replace(/\r\n/g, "\n")
    .trim() || null;
const tokens = (value: string | null) =>
  value
    ? value
        .split(/[,;，]/)
        .map((value) => value.trim())
        .filter(Boolean)
    : [];
const sorted = (values: Iterable<number>) => [...values].sort((a, b) => a - b);

export function verifyCatalogSources(
  dataset: Dataset,
  observations: ClientReadRecords,
  tables: Tables,
  source: string,
  availableDyeingGroups: ReadonlySet<number>,
  fieldProvenance: readonly FieldProvenance[] = [],
  relatedItemIds: readonly number[] = [],
): ReadonlySet<number> {
  const tags = verifyCatalogTags(dataset, observations, tables, source, fieldProvenance);
  const base = verifyBaseAdmissions(observations, tables, source, fieldProvenance, tags);
  const playerClothingIds = verifyListedEntries(dataset, tables, tags, base);
  const outfits = verifyNeighborOutfits(dataset, tables, source, playerClothingIds);
  const formal = verifyFormalAdmissions(
    dataset,
    observations,
    tables,
    fieldProvenance,
    relatedItemIds,
    tags,
    base.expectedBase,
    outfits,
  );
  verifyItemTags(dataset, tables, tags);
  const directIngredientIds = verifyDropsAndRecipes(dataset, tables, tags);
  verifyNeighborGifts(dataset, tables);
  verifyReferenceItems(dataset, tables, tags, formal, availableDyeingGroups, directIngredientIds);
  const { appearance } = base;
  return new Set([...appearance].filter(([, { tag }]) => tag === "发型").map(([id]) => id));
}

type CatalogSources = ReturnType<typeof verifyCatalogTags>;
function verifyCatalogTags(
  dataset: Dataset,
  observations: ClientReadRecords,
  tables: Tables,
  source: string,
  fieldProvenance: readonly FieldProvenance[],
) {
  const manifest = readJson<BinDataAsset[]>(path.join(source, "bindata-manifest.json"));
  const asset = (name: string) => {
    const entry = manifest.find((entry) => entry.Name === name);
    assert.ok(entry, `Frozen BinData ${name}`);
    return entry;
  };
  const raw = (entry: BinDataAsset) => readJson(path.join(source, entry.file));
  // 此处仅复用字节结构解码，标签合并、祖先遍历与目录规则独立计算。
  const tagAsset = asset(profile.binData.tags);
  const displayAsset = asset(profile.binData.tagDisplay);
  const { tree, tagDisplay } = parseTagBinData(raw(tagAsset), raw(displayAsset));
  const tags = Object.values(tree).sort((a, b) => a.TagId - b.TagId);
  const declaredKeys = Object.values(tagDisplay).map((value) => value.nameInGame?.textId?.trim());
  const textKeys = new Map<number, string>();
  for (const tag of tags) {
    const explicit = tagDisplay[tag.TagId]?.nameInGame?.textId;
    const name = tag.EnumName;
    const inferred = name === "FurnitureSize" ? name : `TagDisplayName_${name}`;
    const candidates = [explicit, explicit?.trim()];
    if (
      name &&
      !declaredKeys.includes(inferred) &&
      !tags.some((other) => other !== tag && other.EnumName === name)
    )
      candidates.push(inferred);
    const key = candidates.find((key) => key && tables.key(key));
    if (key) textKeys.set(tag.TagId, key);
  }
  assert.deepEqual(
    dataset.gameplayTags.tags,
    tags.map((tag) => ({
      id: tag.TagId,
      internalName: tag.TagName,
      parentId: tag.ParentId === 4294967295 ? null : tag.ParentId,
      displayName: tables.key(textKeys.get(tag.TagId)),
    })),
    "Independent gameplay tag definitions",
  );
  const byName = new Map(tags.map((tag) => [tag.TagName, tag]));
  const seasonDisplay = dataset.catalog.items.some((item) => item.kind === "creature")
    ? parseCreatureDisplay(raw(asset(profile.binData.creatureDisplay)))
    : {};
  verifyListAttributes(dataset, observations, tables, (key) => {
    const direct = tables.key(seasonDisplay[key]?.textContent?.textId ?? key);
    if (direct !== null) return direct;
    const matches = tags.filter((tag) => tag.EnumName === key);
    assert.ok(matches.length <= 1, `Ambiguous season key ${key}`);
    return tables.key(textKeys.get(matches[0]?.TagId ?? -1));
  });
  const ancestors = (names: string[]): Set<string> => {
    const result = new Set<string>();
    for (const name of names) {
      let current = byName.get(name);
      const seen = new Set<number>();
      assert.ok(current, `Unknown source tag ${name}`);
      while (current) {
        assert.ok(!seen.has(current.TagId), "Tag ancestry cycle");
        seen.add(current.TagId);
        result.add(current.TagName);
        current = tree[current.ParentId];
      }
    }
    return result;
  };
  const main = tables.byId(profile.roots.items),
    ui = new Map(tables.rows(profile.roots.ui).map((row) => [tables.id(row), row]));
  const tagSources = (tag: string) => {
    const sources: EvidenceSource[] = [tagAsset, displayAsset].map((entry) => ({
      kind: "asset",
      file: entry.Source,
      pathId: String(entry.PathID),
    }));
    const key = textKeys.get(byName.get(tag)!.TagId);
    const label = key ? tables.textmap[hashTextKey(key)] : undefined;
    if (label?.nameZh)
      sources.push({
        kind: "table",
        file: "prepared/ed.obb",
        table: 1,
        rowOffset: label.rowOffset,
        fields: [1],
      });
    return sources;
  };
  const tagProofs = fieldProvenance.filter(
    (proof) => proof.entity.collection === "gameplayTags.tags",
  );
  for (const tag of tags)
    verifyFieldSources(tagProofs, "gameplayTags.tags", tag.TagId, "$", tagSources(tag.TagName));
  return { main, ui, byName, ancestors, tagSources };
}

function verifyBaseAdmissions(
  observations: ClientReadRecords,
  tables: Tables,
  source: string,
  fieldProvenance: readonly FieldProvenance[],
  { main, byName, ancestors }: CatalogSources,
) {
  const manual = readJson<SupplementalAdmissions>(
    path.join(source, "supplemental-admissions.json"),
  );
  const appearance = verifyAppearanceAdmissions(
    tables,
    observations.diagnostics,
    fieldProvenance,
    (row) => ancestors(tokens(tables.string(row, 6)).filter((tag) => byName.has(tag))),
  );
  const mysteryDishes = new Set<number>();
  for (const recipe of tables.rows(profile.roots.recipes)) {
    const product = tables.uint(recipe, 4);
    const item = main.get(product);
    if (
      !item ||
      product === null ||
      !tokens(tables.string(item, 6)).includes("食物") ||
      !tokens(tables.string(item, 7)).includes("神秘菜肴")
    )
      continue;
    assert.ok(!mysteryDishes.has(product), `Duplicate mystery dish recipe ${product}`);
    mysteryDishes.add(product);
    const rows = [fieldSource(item, [0, 6, 7]), fieldSource(recipe, [0, 4])];
    const admission = observations.diagnostics.admissions.find((entry) => entry.id === product);
    assert.deepEqual(
      admission?.admissionSources.filter((source) => source.kind === "mysteryDish"),
      [{ kind: "mysteryDish", rows }],
    );
    verifyFieldSources(fieldProvenance, "catalog.items", product, "kind", rows);
  }
  const unconfirmedAppearances = new Set(
    observations.diagnostics.investigation.appearances.map(({ id }) => id),
  );
  const expectedBase = new Set([
    ...tables
      .rows(profile.roots.content)
      .filter((row) => tables.byte(row, 1, 0) !== 1 && !unconfirmedAppearances.has(tables.id(row)))
      .map((row) => tables.id(row)),
    ...appearance.keys(),
    ...mysteryDishes,
  ]);
  for (const { id } of manual.entries) {
    assert.ok(!expectedBase.has(id), `请移除已由客户端规则收录的补录物品 ${id}`);
    expectedBase.add(id);
  }
  assert.deepEqual(
    sorted(observations.diagnostics.collection.items.map((entry) => entry.id)),
    sorted(expectedBase),
    "Independent encyclopedia/manual admission",
  );
  return { expectedBase, manual, appearance, mysteryDishes };
}

function verifyListedEntries(
  dataset: Dataset,
  tables: Tables,
  { main, ui, byName, ancestors }: CatalogSources,
  { expectedBase, manual, appearance, mysteryDishes }: ReturnType<typeof verifyBaseAdmissions>,
) {
  const memberKinds: Record<string, string> = {
    furniture: "furniture",
    clothing: "clothing",
    creatures: "creature",
    plants: "plant",
    dishes: "dish",
    miscellaneous: "material",
  };
  const groups: Record<number, string> = {
    1: "creature",
    2: "plant",
    3: "dish",
    4: "furniture",
    5: "clothing",
    6: "material",
  };
  const collectionKinds: Record<string, string> = {
    家具套组: "furniture",
    服装套组: "clothing",
    鱼套组: "creature",
    昆虫套组: "creature",
    赶海生物套组: "creature",
    作物套组: "plant",
    花套组: "plant",
    烹饪套组: "dish",
  };
  const playerClothingIds = new Set<number>();
  for (const id of expectedBase) {
    const item = dataset.catalog.items.find((entry) => entry.id === id);
    const collection = dataset.catalog.collections.find((entry) => entry.id === id);
    const record = item ?? collection;
    assert.ok(
      record && !("kind" in record && record.kind === "reference"),
      `Missing listed entry ${id}`,
    );
    const row = main.get(id);
    assert.ok(row);
    assert.equal(record.name, text(tables.text(row, 1)), `Independent name ${id}`);
    assert.ok("rarity" in record);
    assert.equal(
      record.rarity,
      ui.has(id) ? tables.uint(ui.get(id), 15, 0) : null,
      `Independent rarity ${id}`,
    );
    const override = manual.entries.find((entry) => entry.id === id);
    const encyclopedia = tables.rows(profile.roots.content).find((row) => tables.id(row) === id);
    let kind: string;
    let subgroupId: number | null = null;
    let hairstyle = false;
    const appearanceAdmission = appearance.get(id);
    if (appearanceAdmission) {
      kind = "appearance";
      const { tag: appearanceTag, initiallyAvailable } = appearanceAdmission;
      hairstyle = appearanceTag === "发型";
      assert.ok(item?.kind === "appearance", `Missing appearance ${id}`);
      assert.equal(item.initiallyAvailable, initiallyAvailable, `Initial availability ${id}`);
    } else if (mysteryDishes.has(id)) {
      kind = "dish";
    } else if (override && !encyclopedia) {
      kind = memberKinds[override.category]!;
    } else if ([500, 501].includes(tables.uint(row, 2, 0))) {
      const categories = tokens(tables.string(row, 6)).flatMap((name) =>
        collectionKinds[name] ? [collectionKinds[name]!] : [],
      );
      assert.equal(categories.length, 1);
      kind = categories[0]!;
      assert.ok(collection);
      assert.equal(collection.memberKind, kind, `Independent collection classification ${id}`);
      const { furniture, clothing, ui } = profile.roots;
      const table = kind === "furniture" ? furniture : kind === "clothing" ? clothing : ui;
      const field = table === ui ? 35 : 9;
      const members = new Set<number>();
      for (const sourceTable of new Set([ui, table]))
        for (const row of tables.rows(sourceTable))
          if (
            tables.uint(row, sourceTable === ui ? 35 : field) === id &&
            expectedBase.has(tables.id(row)) &&
            dataset.catalog.items.some((item) => item.id === tables.id(row) && item.kind === kind)
          )
            members.add(tables.id(row));
      assert.deepEqual(
        collection.memberIds,
        members.size ? sorted(members) : null,
        `Independent member relationships ${id}`,
      );
      continue;
    } else {
      const names = ancestors([
        ...tokens(tables.string(row, 6)),
        ...tokens(tables.string(row, 15)),
      ]);
      const matched = tables
        .rows(profile.roots.categories)
        .filter((row) => tokens(tables.string(row, 5)).some((name) => names.has(name)));
      assert.equal(matched.length, 1, `Independent category ${id}`);
      kind = groups[tables.id(matched[0])]!;
      subgroupId = tables.uint(matched[0], 3);
    }
    assert.ok(item && item.kind !== "reference");
    assert.equal(item.kind, kind, `Independent item classification ${id}`);
    if (kind === "clothing") playerClothingIds.add(id);
    if (item.kind === "plant" || item.kind === "clothing") {
      const tab = tables
        .rows(profile.roots.categories)
        .find((row) => tables.uint(row, 3) === subgroupId);
      assert.deepEqual(
        item.omnidexTab,
        subgroupId ? { id: subgroupId, label: tables.text(tab, 4) } : undefined,
      );
      if (item.kind === "plant")
        assert.deepEqual(
          item.flowerColorTagIds,
          subgroupId === 302
            ? tokens(tables.string(row, 9)).map((name) => byName.get(name)!.TagId)
            : null,
        );
    }
    if (item.kind === "plant")
      assert.equal(
        item.plantType,
        subgroupId === 302 ? "flower" : subgroupId === 301 ? "crop" : undefined,
      );
    if (item.kind === "appearance") assert.equal(!!item.hairstyle, hairstyle);
    if (item.kind === "clothing") assert.equal(!!item.toolSkin, subgroupId === 511);
  }
  return playerClothingIds;
}

function verifyNeighborOutfits(
  dataset: Dataset,
  tables: Tables,
  source: string,
  playerClothingIds: ReadonlySet<number>,
) {
  const allowed = readJson<{ id: number; name: string }[]>(
    path.join(source, "neighbor-allowlist.json"),
  );
  const allowedIds = new Set(allowed.map((entry) => entry.id));
  assert.deepEqual(
    dataset.neighbors.neighbors.map((entry) => ({ id: entry.id, name: entry.name })),
    allowed,
    "Independent frozen neighbor admission",
  );
  const wardrobeItemIds = new Set(
    dataset.catalog.purchaseOffers
      .filter((offer) => offer.shopId === "neighborWardrobe")
      .map((offer) => offer.deliveredItemId),
  );
  const outfits = tables.rows(profile.roots.neighborOutfits).flatMap((row) => {
    const id = tables.id(row);
    const npc = tables.uint(row, 1),
      player = tables.uint(row, profile.fields.neighborOutfitModels + 4);
    if (npc !== null && !allowedIds.has(npc)) return [];
    if (id >= 1_000_000 && player !== null && playerClothingIds.has(player)) return [id];
    return npc !== null && wardrobeItemIds.has(id) ? [id] : [];
  });
  assert.deepEqual(
    sorted(
      dataset.catalog.items
        .filter((entry) => entry.kind === "neighborOutfit")
        .map((entry) => entry.id),
    ),
    sorted(outfits),
    "Independent outfit admission",
  );
  return outfits;
}

function verifyFormalAdmissions(
  dataset: Dataset,
  observations: ClientReadRecords,
  tables: Tables,
  fieldProvenance: readonly FieldProvenance[],
  relatedItemIds: readonly number[],
  { main, tagSources }: CatalogSources,
  expectedBase: Set<number>,
  outfits: readonly number[],
) {
  const seedIds = observations.diagnostics.collection.seeds.map((entry) => entry.id);
  const craftingProducts = new Set(
    dataset.catalog.items.filter((item) => item.kind === "furniture").map((item) => item.id),
  );
  const cardIds = tables.rows(profile.roots.craftingRecipes).flatMap((row) => {
    const id = tables.id(row);
    return tables.uint(main.get(id), 2) === 19 && craftingProducts.has(tables.uint(row, 1, 0))
      ? [id]
      : [];
  });
  const fruitIds = tables.rows(369).map((row) => {
    const id = tables.id(row);
    assert.equal(tables.uint(main.get(id), 2), 59, `Luca fruit identity ${id}`);
    assert.equal(tables.text(main.get(id), 1), tables.text(row, 1));
    verifyFieldSources(fieldProvenance, "catalog.items", id, "kind", [
      fieldSource(row, [0, 1, 2]),
      fieldSource(main.get(id)!, [0, 1, 2]),
    ]);
    return id;
  });
  assert.deepEqual(
    sorted(dataset.catalog.items.filter((item) => item.kind === "lucaFruit").map(({ id }) => id)),
    sorted(fruitIds),
    "Exact Luca fruit admission",
  );
  const expectedFormal = new Set([
    ...fruitIds,
    ...verifyConstruction(dataset, tables),
    ...expectedBase,
    ...verifyHarvestablePlants(
      tables,
      dataset.catalog,
      expectedBase,
      fieldProvenance,
      observations.diagnostics.exclusions,
    ),
    ...seedIds,
    ...cardIds,
    ...verifyCookingItems(dataset.catalog, tables, observations.diagnostics.cookingItemExclusions),
    ...outfits,
    ...relatedItemIds,
  ]);
  const expectedStages = new Set(
    observations.diagnostics.collection.growths.flatMap((growth) =>
      growth.stages.map((stage) => stage.stageItemId),
    ),
  );
  for (const id of verifyFlowerStages(tables, dataset.catalog, fieldProvenance, expectedStages))
    expectedStages.add(id);
  const extraStages = [...expectedStages].filter((id) => !expectedFormal.has(id));
  assert.deepEqual(
    sorted(
      dataset.catalog.items.filter((item) => item.kind === "growthStage").map((item) => item.id),
    ),
    sorted(extraStages),
    "Exact additional growth stage admission",
  );
  for (const id of extraStages) expectedFormal.add(id);
  const giftBoxes = verifyGiftBoxes(dataset.catalog, observations, tables, fieldProvenance);
  for (const id of verifyUtilityItems(
    dataset,
    tables,
    fieldProvenance,
    expectedFormal,
    tagSources,
    giftBoxes,
  ))
    expectedFormal.add(id);
  const actualFormal = [
    ...dataset.catalog.items.filter((entry) => entry.kind !== "reference"),
    ...dataset.catalog.collections,
  ].map((entry) => entry.id);
  assert.deepEqual(sorted(actualFormal), sorted(expectedFormal), "Exact formal admission union");
  return expectedFormal;
}

function verifyConstruction(dataset: Dataset, tables: Tables) {
  const ids: number[] = [];
  const config = profile.construction;
  for (const key of ["roads", "decalGroups", "decals"] as const) {
    const rows = tables.rows(config[key].table);
    const expected = rows.flatMap<{
      id: number;
      name: string | null;
      groupId?: number | null;
      unlockItemId?: number | null;
    }>((row) => {
      const id = tables.id(row);
      const name = tables.text(row, 1);
      if (key === "decals") return [{ id, name, groupId: tables.uint(row, 2) }];
      const unlockItemId = tables.uint(row, key === "roads" ? 5 : 3);
      if (
        unlockItemId === null &&
        id !== (key === "roads" ? config.unlinkedRoad.id : config.unlinkedGroup.id)
      )
        return [];
      if (unlockItemId !== null) {
        ids.push(unlockItemId);
        assert.equal(
          dataset.catalog.items.find((item) => item.id === unlockItemId)?.kind,
          key === "roads" ? "roadUnlock" : "decalGroupUnlock",
        );
      }
      return [{ id, name, unlockItemId }];
    });
    assert.deepEqual(
      dataset.construction[key].map(({ image: _image, ...entry }) => entry),
      expected,
      `Construction ${key}`,
    );
  }
  return ids;
}

function verifyItemTags(dataset: Dataset, tables: Tables, { main, ui, byName }: CatalogSources) {
  const types = tables.byId(profile.roots.types, (row) =>
    tables.string(row, profile.fields.types.typetag),
  );
  for (const item of dataset.catalog.items) {
    if (item.kind === "reference") continue;
    const row = main.get(item.id);
    assert.ok(row);
    if (item.kind === "growthStage") {
      assert.equal(item.name, text(tables.text(row, 1)), `Independent stage name ${item.id}`);
      assert.equal(
        item.description,
        text(tables.text(ui.get(item.id), 27)),
        `Independent stage description ${item.id}`,
      );
      assert.equal(
        item.rarity,
        ui.has(item.id) ? tables.uint(ui.get(item.id), 15, 0) : null,
        `Independent stage rarity ${item.id}`,
      );
    }
    const type = types.get(tables.uint(row, 2, 0));
    assert.ok(type);
    const names = [
      ...[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].flatMap((field) =>
        tokens(tables.string(row, field)),
      ),
      ...tokens(tables.string(type, 10)),
    ];
    const expected = [
      ...new Set(
        names.map((name) => {
          const tag = byName.get(name);
          assert.ok(tag, `Unknown direct tag ${name}`);
          return tag.TagId;
        }),
      ),
    ];
    assert.deepEqual(item.tagIds, expected, `Independent ordered tag union ${item.id}`);
  }
}

function verifyDropsAndRecipes(
  dataset: Dataset,
  tables: Tables,
  { main, ancestors, byName }: CatalogSources,
) {
  const directIngredientIds = new Set<number>();
  for (const item of dataset.catalog.items) {
    if (item.kind === "plant") {
      const treeRow = tables
        .rows(profile.roots.treeGrowth)
        .find((row) => tables.id(row) === item.id);
      const fruit = tables.uint(treeRow, 1),
        group = tables.uint(treeRow, 5);
      const products = tables
        .rows(profile.roots.randomPools)
        .filter((row) => group !== null && tables.id(row) === group)
        .map((row) => tables.uint(row, 2));
      const expected = [
        ...(fruit === null ? [] : [{ itemId: fruit, source: "fruit" }]),
        ...[...new Set(products)].map((itemId) => ({ itemId, source: "felling" })),
      ];
      assert.deepEqual(
        item.drops,
        expected.length ? expected : null,
        `Independent published plant drops ${item.id}`,
      );
    }
    if (item.kind === "dish" && item.cookingRecipe) {
      const row = tables.rows(profile.roots.recipes).find((row) => tables.uint(row, 4) === item.id);
      assert.ok(row);
      const candidates = (name: string): number[] =>
        [...main].flatMap(([id, row]) =>
          id !== null &&
          ancestors(
            [...tokens(tables.string(row, 6)), ...tokens(tables.string(row, 15))].filter((tag) =>
              byName.has(tag),
            ),
          ).has(name)
            ? [id]
            : [],
        );
      const expectedSlots = profile.fields.recipes.slotTags.flatMap<RecipeSlot>((field, index) => {
        const position = index + 1,
          raw = tables.string(row, field),
          itemId = tables.uint(row, field + 1);
        if (itemId !== null) {
          assert.ok(
            main.has(itemId) && raw === null,
            `Invalid direct ingredient ${item.id} slot ${position}`,
          );
          directIngredientIds.add(itemId);
          return [{ position, kind: "item", itemId }];
        }
        if (raw === null) {
          assert.ok(
            [2, 3, 4].every((offset) => tables.fields(row)[field + offset] == null),
            `Incomplete slot ${item.id}/${position}`,
          );
          return [];
        }
        const alternatives = raw
          .trim()
          .split("|")
          .map((term) => term.split("&").map((name) => name.trim()));
        const terms = alternatives.map((names) =>
          names.map((name) => {
            const tag = byName.get(name);
            assert.ok(tag);
            return { kind: "tag" as const, tagId: tag.TagId };
          }),
        );
        const expression: IngredientExpression =
          terms.length === 1
            ? terms[0]!.length === 1
              ? terms[0]![0]!
              : { kind: "all", terms: terms[0]! }
            : {
                kind: "any",
                terms: terms.map((terms) =>
                  terms.length === 1 ? terms[0]! : { kind: "all", terms },
                ),
              };
        const ids = new Set(
          alternatives.flatMap((names) => {
            const [first, ...rest] = names.map(candidates);
            return first!.filter((id) => rest.every((values) => values.includes(id)));
          }),
        );
        return [{ position, kind: "tags", expression, itemIds: sorted(ids) }];
      });
      assert.deepEqual(
        item.cookingRecipe.slots,
        expectedSlots,
        `Independent cooking slot expressions and memberships ${item.id}`,
      );
    }
  }
  return directIngredientIds;
}

function verifyNeighborGifts(dataset: Dataset, tables: Tables) {
  for (const neighbor of dataset.neighbors.neighbors)
    for (const [code, level] of [
      [1, "love"],
      [2, "favor"],
      [4, "dislike"],
    ] as const) {
      const rows = tables
        .rows(profile.roots.neighborGiftPreferences)
        .filter((row) => tables.uint(row, 0) === neighbor.id && tables.uint(row, 1) === code);
      const ids = (field: number) =>
        [
          ...new Set(
            rows.flatMap((row) =>
              (tables.string(row, field) ?? "").split(";").filter(Boolean).map(Number),
            ),
          ),
        ].sort((a, b) => a - b);
      assert.deepEqual(
        neighbor.gifts[level],
        { itemIds: ids(3), tagIds: ids(4) },
        `Independent gift relationship ${neighbor.id}:${level}`,
      );
    }
}

function verifyReferenceItems(
  dataset: Dataset,
  tables: Tables,
  { main, byName, ancestors }: CatalogSources,
  formal: ReadonlySet<number>,
  availableDyeingGroups: ReadonlySet<number>,
  directIngredientIds: ReadonlySet<number>,
) {
  const references = new Set([
    ...dataset.catalog.gathering.flatMap((group) =>
      group.activity === "mining" ? [group.itemId] : [],
    ),
    ...dataset.catalog.purchaseOffers.flatMap((offer) => [
      offer.deliveredItemId,
      offer.currencyItemId,
    ]),
    ...dataset.catalog.sellPrices.map(({ currencyItemId }) => currencyItemId),
  ]);
  for (const row of tables.rows(profile.hairDyeing.unlockTable)) {
    if (!availableDyeingGroups.has(tables.id(row))) continue;
    for (const field of tables.uint(row, 4) === 2 ? [3, 5] : [3]) {
      const cost = tables.string(row, field)?.trim();
      if (cost) references.add(Number(cost.split("_")[0]));
    }
  }
  for (const islet of dataset.starsea.islets) {
    for (const id of islet.displayedCreatureIds ?? []) references.add(id);
    for (const id of islet.displayedSpecialtyIds ?? []) references.add(id);
  }
  for (const neighbor of dataset.neighbors.neighbors) {
    for (const story of neighbor.stories) references.add(story.readingReward.itemId);
    for (const preference of Object.values(neighbor.gifts))
      for (const id of preference.itemIds) references.add(id);
    for (const { upgrade } of neighbor.house?.stages ?? []) {
      if (!upgrade) continue;
      references.add(upgrade.blueprint.itemId);
      for (const material of upgrade.materials) references.add(material.itemId);
    }
  }
  // 食材引用来自原始食材标签，不能只依赖发布槽位中已经使用的候选。
  const ingredientRoot = byName.get("食材");
  for (const id of directIngredientIds) references.add(id);
  if (ingredientRoot)
    for (const [id, row] of main)
      if (
        id !== null &&
        ancestors(
          [...tokens(tables.string(row, 6)), ...tokens(tables.string(row, 15))].filter((name) =>
            byName.has(name),
          ),
        ).has("食材")
      )
        references.add(id);
  for (const item of [...dataset.fertilizerBlend.ingredients, ...dataset.fertilizerBlend.products])
    references.add(item.itemId);
  for (const item of dataset.catalog.items) {
    if (item.kind === "inspoCard")
      for (const material of item.craftingRecipe.craftingMaterials ?? [])
        references.add(material.itemId);
    if (item.kind === "plant") for (const drop of item.drops ?? []) references.add(drop.itemId);
    if (item.kind === "utilityItem" && item.giftBox)
      for (const source of item.giftBox.sources)
        if ("itemId" in source) references.add(source.itemId);
    if (item.kind === "neighborOutfit" && item.playerItemId !== null)
      references.add(item.playerItemId);
  }
  assert.deepEqual(
    sorted(
      dataset.catalog.items.filter((entry) => entry.kind === "reference").map((entry) => entry.id),
    ),
    sorted([...references].filter((id) => !formal.has(id))),
    "Exact reference item closure",
  );
}
