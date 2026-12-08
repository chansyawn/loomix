import { z } from "zod";
import { catalogCardKinds, catalogCardTarget } from "../catalog/cards.ts";
import {
  CollectionMemberKindSchema,
  ItemSchema,
  flowerSeriesRecipes,
  hasCatalogItemDetail,
} from "../catalog/items.ts";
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
    record.extend({
      kind: z.literal("card"),
      cardKind: z.enum(catalogCardKinds),
      targetId: IdSchema,
      overviewOnly: z.literal(true).optional(),
    }),
    record.extend({
      kind: z.enum(["neighbor", "region", "islet", "vignette", "flowerSeries"]),
    }),
  ])
  .array();
export type SearchRecord = z.infer<typeof SearchIndexSchema>[number];

export function buildSearchIndex(dataset: Dataset): SearchRecord[] {
  const { catalog, neighbors, starsea, vignettes } = dataset;
  const rows: SearchRecord[] = [];
  const flowers = new Set<number>();
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  for (const item of catalog.items.filter(hasCatalogItemDetail)) {
    const row: SearchRecord = { kind: "item", itemKind: item.kind, id: item.id, name: item.name };
    if ("category" in item && item.category) row.keywords = [item.category];
    if (item.kind === "creature" && item.scientificName) row.aliases = [item.scientificName];
    if (item.kind === "plant" && item.category === "花") flowers.add(item.id);
    rows.push(row);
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
      ...(card.kind === "appearanceUnlockCard" &&
        (!card.front || !target.image) && { overviewOnly: true }),
      ...(card.name !== target.name && { aliases: [target.name] }),
    });
  }
  for (const series of catalog.collections) {
    const { id, name } = series;
    rows.push({ kind: "collection", memberKind: series.memberKind, id, name });
    if (
      series.memberKind === "plant" &&
      flowerSeriesRecipes(
        series.flowerHybridization,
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
      aliases: [profile.nickname, profile.englishName].filter((alias): alias is string =>
        Boolean(alias),
      ),
    });
  for (const { id, name, galaxyName } of starsea.regions)
    rows.push({ kind: "region", id, name, keywords: [galaxyName] });
  for (const { id, name } of starsea.islets) rows.push({ kind: "islet", id, name });
  const english = dataset.context.locale === "en-US";
  for (const { id, name } of vignettes.templates)
    rows.push({
      kind: "vignette",
      id,
      name: english ? name.en : name.zh,
      aliases: [english ? name.zh : name.en],
    });
  return rows;
}
