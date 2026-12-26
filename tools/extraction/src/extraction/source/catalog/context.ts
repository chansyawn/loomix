import path from "node:path";
import type { TableRow, BinDataAsset, IndexedAsset, IconMatch } from "../../types.ts";
import { readJson } from "../../../workflow/json.ts";
import { profile } from "../../../profile.ts";
import { Tables } from "../decode/tables.ts";
import { readPoolIndex } from "../random-pools/read.ts";
import type { RandomPool } from "../random-pools/model.ts";
import { parseCreatureDisplay } from "../decode/bindata.ts";
import { loadClientGameplayTags } from "../gameplay-tags/client.ts";
import type { ClientGameplayTags } from "../gameplay-tags/client.ts";
import { createIconResolver } from "../../images/resolve.ts";
import { createVocabulary } from "./vocabulary.ts";
import type { Vocabulary } from "./vocabulary.ts";
import { readAdmissions } from "./admissions.ts";
import { readAppearanceAdmissions } from "./appearance.ts";
import { classify, resolveMemberships } from "./scope.ts";
import type { Scope } from "./scope.ts";
import { buildIngredientCategories } from "./recipes.ts";
import type { IngredientCategoryBuild } from "./recipes.ts";

export interface ContentContext {
  tables: Tables;
  randomPools: ReadonlyMap<number, RandomPool>;
  vocabulary: Vocabulary;
  gameplayTags: ClientGameplayTags;
  scope: Scope;
  main: Map<number | null, TableRow>;
  ui: Map<number | null, TableRow>;
  creatures: Map<number | null, TableRow>;
  recipesByProduct: Map<number, TableRow>;
  recipeRows: TableRow[];
  outsideRecipeRows: TableRow[];
  ingredientCategoryBuild: IngredientCategoryBuild;
  resolveIcon(reference: string): IconMatch | null;
}

export function uiSignature(tables: Tables) {
  const fields = profile.fields.ui;
  return (row: TableRow) => ({
    numbers: [0, 8, 9, fields.rarity, fields.description, fields.series].map((field) =>
      tables.uint(row, field, 0),
    ),
    strings: [
      fields.smallIcon,
      fields.largeIcon,
      fields.habitat,
      fields.region,
      fields.times,
      fields.weather,
      fields.seasons,
    ].map((field) => tables.string(row, field)),
  });
}

export function createContentContext(work: string): ContentContext {
  const tables = new Tables(path.join(work, "prepared"));
  const manifests = readJson<BinDataAsset[]>(path.join(work, "bindata-manifest.json"));
  const bin = (name: string) => {
    const file = manifests.find((asset) => asset.Name === name)?.file ?? "missing-bindata";
    return readJson(path.isAbsolute(file) ? file : path.join(work, file));
  };
  const gameplayTags = loadClientGameplayTags(work, tables);
  const display = parseCreatureDisplay(bin(profile.binData.creatureDisplay));
  const vocabulary = createVocabulary(tables, gameplayTags.index, display);
  const main = tables.byId(profile.roots.items);
  const creatures = tables.byId(profile.roots.creatures);
  const contentRows = tables.rows(profile.roots.content);
  const encyclopedia = new Map(contentRows.map((row) => [tables.id(row), row]));
  if (encyclopedia.size !== contentRows.length)
    throw new Error(`Duplicate IDs in content table ${profile.roots.content}`);
  const recipeRows = tables.rows(profile.roots.recipes);
  const classification = classify(
    tables,
    vocabulary,
    main,
    readAdmissions(work),
    encyclopedia,
    readAppearanceAdmissions(tables, main, encyclopedia, vocabulary),
    recipeRows,
  );
  const ui = tables.byId(profile.roots.ui, uiSignature(tables), classification.ids);
  const scope = resolveMemberships(tables, classification);

  const ingredientCategoryBuild = buildIngredientCategories(tables, vocabulary, scope);
  const recipesByProduct = new Map<number, TableRow>();
  const outsideRecipeRows: TableRow[] = [];
  for (const row of recipeRows) {
    const id = tables.uint(row, 4);
    if (id == null) continue;
    if (scope.groups.get(id) !== "dishes.item") {
      outsideRecipeRows.push(row);
      continue;
    }
    if (recipesByProduct.has(id)) throw new Error(`Duplicate dish recipe ${id}`);
    recipesByProduct.set(id, row);
  }

  return {
    tables,
    randomPools: readPoolIndex(tables),
    vocabulary,
    gameplayTags,
    scope,
    main,
    ui,
    creatures,
    recipesByProduct,
    recipeRows,
    outsideRecipeRows,
    ingredientCategoryBuild,
    resolveIcon: createIconResolver(
      readJson<IndexedAsset[]>(path.join(work, "prepared", "textures.json")),
      readJson<IndexedAsset[]>(path.join(work, "prepared", "sprites.json")),
    ),
  };
}
