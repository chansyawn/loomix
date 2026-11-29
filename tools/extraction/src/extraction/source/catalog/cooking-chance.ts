import type { CookingChanceSource } from "@loomix/schema/catalog";
import { profile } from "../../../profile.ts";
import type { Tables } from "../decode/tables.ts";
import { localizedSources, tableSource, type CollectionSource } from "./collection/evidence.ts";

export function readCookingChanceSources(tables: Tables, products: ReadonlySet<number>) {
  const levelRows = tables.rows(profile.roots.chefLevels);
  const milestone = (hash: number) => {
    const matches = levelRows.filter((row) => tables.uint(row, 10) === hash);
    const row = matches[0];
    if (!row || matches.length !== 1 || !tables.text(row, 10))
      throw new Error(`Missing or ambiguous cooking level text ${hash}`);
    const level = tables.uint(row, 1);
    if (!level) throw new Error(`Missing chef level at ${row.rowOffset}`);
    return {
      level,
      sources: [tableSource(tables, row, [1]), ...localizedSources(tables, row, [10])],
    };
  };
  const unlock = milestone(profile.cookingChance.unlockText);
  const increase = milestone(profile.cookingChance.increaseText);
  if (increase.level <= unlock.level) throw new Error("Invalid cooking chance milestones");
  const levels = new Set(levelRows.map((row) => tables.uint(row, 1)));
  const byProduct = new Map<
    number,
    { value: CookingChanceSource; sources: CollectionSource[]; levels: Set<number> }
  >();
  const records = tables.rows(profile.roots.cookingChanceSources).map((row) => {
    const productId = tables.id(row);
    const dishCategory = tables.string(row, 1);
    const rawChance = tables.string(row, 2);
    const level = tables.uint(row, 3);
    if (!products.has(productId) || !dishCategory || !rawChance || !level || !levels.has(level))
      throw new Error(`Invalid cooking chance row ${productId} at ${row.rowOffset}`);
    const entry = byProduct.get(productId) ?? {
      value: {
        dishCategory,
        minChefLevel: unlock.level,
        increasedChanceAtChefLevel: increase.level,
      },
      sources: [...unlock.sources, ...increase.sources],
      levels: new Set<number>(),
    };
    if (entry.value.dishCategory !== dishCategory || entry.levels.has(level))
      throw new Error(`Conflicting cooking chance ${productId} level ${level} at ${row.rowOffset}`);
    entry.levels.add(level);
    const source = tableSource(tables, row, [0, 1, 2, 3]);
    entry.sources.push(source);
    byProduct.set(productId, entry);
    return { productId, dishCategory, level, rawChance, source };
  });
  for (const [id, entry] of byProduct)
    if (entry.levels.size !== levels.size)
      throw new Error(`Incomplete cooking chance levels for ${id}: ${[...entry.levels].join(",")}`);
  return { byProduct, records };
}
