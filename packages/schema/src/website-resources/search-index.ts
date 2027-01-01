import { z } from "zod";
import { hasCatalogItemDetail } from "./catalog-detail.ts";
import { catalogCardKinds, catalogCardTarget } from "../catalog/cards.ts";
import { CollectionMemberKindSchema, ItemSchema, flowerSeriesRecipes } from "../catalog/items.ts";
import { IdSchema } from "../common/identity.ts";
import type { Dataset } from "../dataset/index.ts";

const record = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  aliases: z.array(z.string().min(1)).optional(),
  keywords: z.array(z.string().min(1)).optional(),
});
export const SearchIndexSchema = z
  .discriminatedUnion("kind", [
    record.extend({
      kind: z.literal("item"),
      itemKind: z.enum(ItemSchema.options.map((option) => option.shape.kind.value)),
    }),
    record.extend({ kind: z.literal("collection"), memberKind: CollectionMemberKindSchema }),
    record.extend({ kind: z.enum(["road", "decalGroup"]) }),
    record.extend({
      kind: z.literal("decal"),
      groupId: IdSchema,
      unlockItemId: IdSchema.nullable(),
    }),
    record.extend({
      kind: z.literal("card"),
      cardKind: z.enum(catalogCardKinds),
      targetId: IdSchema,
    }),
    record.extend({
      kind: z.literal("blueprint"),
      neighborId: IdSchema,
    }),
    record.extend({
      kind: z.enum(["neighbor", "region", "islet", "vignette", "flowerSeries", "themeSeason"]),
    }),
  ])
  .array();
export type SearchRecord = z.infer<typeof SearchIndexSchema>[number];

export function searchAliases(
  name: string,
  ...values: (string | null | undefined)[]
): { aliases?: string[] } {
  const aliases = [
    ...new Set(values.filter((value): value is string => !!value && value !== name)),
  ];
  return aliases.length ? { aliases } : {};
}
export function buildSearchIndex(dataset: Dataset): SearchRecord[] {
  const { catalog, neighbors, starsea, vignettes } = dataset;
  const rows: SearchRecord[] = dataset.themeSeasons.map(({ id, name, subtitle }) => ({
    kind: "themeSeason",
    id,
    name,
    ...searchAliases(name, subtitle),
  }));
  const { roads, decalGroups, decals } = dataset.construction;
  const patternNames = new Map<number, string>();
  for (const [kind, entries] of [
    ["road", roads],
    ["decalGroup", decalGroups],
  ] as const)
    for (const { id, name, unlockItemId } of entries) {
      if (unlockItemId === null) rows.push({ kind, id, name });
      else patternNames.set(unlockItemId, name);
    }
  for (const { id, name, groupId } of decals) {
    const group = decalGroups.find((entry) => entry.id === groupId);
    if (!group) throw new Error(`印花缺少所属组：${id}`);
    rows.push({ kind: "decal", id, name, groupId, unlockItemId: group.unlockItemId });
  }
  const flowers = new Set<number>();
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const houses = new Map<number, number>();
  for (const neighbor of neighbors.neighbors) {
    for (const { upgrade } of neighbor.house?.stages ?? []) {
      if (!upgrade) continue;
      const id = upgrade.blueprint.itemId;
      if (houses.has(id) && houses.get(id) !== neighbor.id)
        throw new Error(`房屋图纸对应多个友邻：${id}`);
      houses.set(id, neighbor.id);
    }
  }
  for (const item of catalog.items) {
    if (item.kind === "neighborHouseBlueprint") {
      const neighborId = houses.get(item.id);
      if (neighborId === undefined) throw new Error(`房屋图纸缺少友邻：${item.id}`);
      rows.push({ kind: "blueprint", id: item.id, name: item.name, neighborId });
      continue;
    }
    if (!hasCatalogItemDetail(item)) continue;
    if (item.kind === "plant" && item.plantType === "flower") flowers.add(item.id);
    rows.push({
      kind: "item",
      itemKind: item.kind,
      id: item.id,
      name: item.name,
      ...searchAliases(
        item.name,
        item.kind === "creature" ? item.scientificName : patternNames.get(item.id),
      ),
    });
  }
  for (const item of catalog.items) {
    const relation = catalogCardTarget(item, items);
    if (!relation) continue;
    const { card, target } = relation;
    rows.push({
      kind: "card",
      cardKind: card.kind,
      id: card.id,
      targetId: target.id,
      name: card.name,
      ...searchAliases(card.name, target.name),
    });
  }
  for (const series of catalog.collections) {
    const { id, name } = series;
    rows.push({ kind: "collection", memberKind: series.memberKind, id, name });
    if (
      series.memberKind === "plant" &&
      flowerSeriesRecipes(
        series.flowerBreeding,
        new Set(series.memberIds?.filter((member) => flowers.has(member))),
      ).length
    )
      rows.push({ kind: "flowerSeries", id, name });
  }
  for (const { id, name, profile } of neighbors.neighbors)
    rows.push({
      kind: "neighbor",
      id,
      name,
      ...searchAliases(name, profile.nickname, profile.englishName),
    });
  for (const { id, name, galaxyName } of starsea.regions)
    rows.push({ kind: "region", id, name, keywords: [galaxyName] });
  for (const { id, name } of starsea.islets) rows.push({ kind: "islet", id, name });
  for (const { id, name } of vignettes.templates) rows.push({ kind: "vignette", id, name });
  return rows;
}
