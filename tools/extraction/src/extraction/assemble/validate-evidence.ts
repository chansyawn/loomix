import type { Dataset } from "@loomix/schema/dataset";
import type { FieldProvenance } from "../evidence/domain-schema.ts";

// 证据只能指向发布数据中实际存在的实体；友邻子数据均通过友邻实体的字段路径定位。
export const evidenceCollections = {
  "construction.roads": (dataset: Dataset) => dataset.construction.roads,
  "construction.decalGroups": (dataset: Dataset) => dataset.construction.decalGroups,
  "construction.decals": (dataset: Dataset) => dataset.construction.decals,
  themeSeasons: (dataset: Dataset) => dataset.themeSeasons,
  "catalog.rewardDisplays": (dataset: Dataset) => dataset.catalog.rewardDisplays,
  "catalog.categoryRewards": (dataset: Dataset) => dataset.catalog.categoryRewards,
  "catalog.shops": (dataset: Dataset) => dataset.catalog.shops,
  "catalog.purchaseOffers": (dataset: Dataset) => dataset.catalog.purchaseOffers,
  "catalog.cookingMastery": (dataset: Dataset) => dataset.catalog.cookingMastery,
  "catalog.sellPrices": (dataset: Dataset) => dataset.catalog.sellPrices,
  "catalog.gathering": (dataset: Dataset) => dataset.catalog.gathering,
  "catalog.hangoutGames": (dataset: Dataset) => dataset.catalog.hangoutGames,
  "catalog.items": (dataset: Dataset) => dataset.catalog.items,
  "catalog.collections": (dataset: Dataset) => dataset.catalog.collections,
  "catalog.inspoBoxes": (dataset: Dataset) => dataset.catalog.inspoBoxes,
  "neighbors.neighbors": (dataset: Dataset) => dataset.neighbors.neighbors,
  "neighbors.rewardEvents": (dataset: Dataset) => dataset.neighbors.rewardEvents,
  "neighbors.commonUnlocks": (dataset: Dataset) => dataset.neighbors.commonUnlocks,
  "gameplayTags.tags": (dataset: Dataset) => dataset.gameplayTags.tags,
  "starsea.regions": (dataset: Dataset) => dataset.starsea.regions,
  "starsea.islets": (dataset: Dataset) => dataset.starsea.islets,
  "starsea.flowerSpawns": (dataset: Dataset) => dataset.starsea.flowerSpawns,
  "starsea.iconStyles": (dataset: Dataset) => dataset.starsea.iconStyles,
  "lifeGuide.categories": (dataset: Dataset) => dataset.lifeGuide.categories,
  "lifeGuide.pages": (dataset: Dataset) => dataset.lifeGuide.pages,
  "vignettes.templates": (dataset: Dataset) => dataset.vignettes.templates,
  "vignettes.fallbackItems": (dataset: Dataset) => dataset.vignettes.fallbackItems,
  "fertilizerBlend.ingredients": (dataset: Dataset) => dataset.fertilizerBlend.ingredients,
  "fertilizerBlend.products": (dataset: Dataset) => dataset.fertilizerBlend.products,
  "hairDyeing.hairstyleConfigs": (dataset: Dataset) => dataset.hairDyeing.hairstyleConfigs,
  "hairDyeing.flowerInputs": (dataset: Dataset) => dataset.hairDyeing.flowerInputs,
  "hairDyeing.flowerRules": (dataset: Dataset) => dataset.hairDyeing.flowerRules,
  "hairDyeing.colorGroups": (dataset: Dataset) => dataset.hairDyeing.colorGroups,
  "hairDyeing.colorBlocks": (dataset: Dataset) => dataset.hairDyeing.colorBlocks,
} as const;
export type EvidenceCollection = keyof typeof evidenceCollections;

export function evidenceEntity(
  dataset: Dataset,
  collection: string,
  id: string | number,
): object | undefined {
  if (collection === "fertilizerBlend" && id === "config") return dataset.fertilizerBlend;
  if (collection === "construction" && id === "config") return dataset.construction;
  if (collection === "hairDyeing.flowerCosts")
    return dataset.hairDyeing.flowerCosts.find((cost) => String(cost.rarity) === String(id));
  if (collection === "neighbors.commonUnlocks")
    return dataset.neighbors.commonUnlocks.find(
      (unlock) => String(unlock.unlockLevel) === String(id),
    );
  const entries = Reflect.get(evidenceCollections, collection) as
    | ((dataset: Dataset) => readonly ({ id: string | number } | { itemId: number })[])
    | undefined;
  return entries?.(dataset).find(
    (entry) => String("id" in entry ? entry.id : entry.itemId) === String(id),
  );
}

export function evidenceField(
  entity: object,
  fieldPath: string,
): { found: boolean; value: unknown } {
  if (fieldPath === "$") return { found: true, value: entity };
  let value: unknown = entity;
  for (const segment of fieldPath.split(".")) {
    if (!value || typeof value !== "object" || !(segment in value))
      return { found: false, value: undefined };
    value = Reflect.get(value, segment);
  }
  return { found: true, value };
}

const sourceKey = (source: FieldProvenance["sources"][number]) => JSON.stringify(source);
const uniqueSources = (sources: FieldProvenance["sources"]) => [
  ...new Map(sources.map((source) => [sourceKey(source), source])).values(),
];

export function validateDomainEvidence(
  dataset: Dataset,
  fields: FieldProvenance[],
): FieldProvenance[] {
  const merged = new Map<string, FieldProvenance>();
  for (const proof of fields) {
    const { collection, id } = proof.entity;
    const entity = evidenceEntity(dataset, collection, id);
    if (!entity) throw new Error(`Unknown evidence entity ${collection}:${id}`);
    if (!evidenceField(entity, proof.fieldPath).found)
      throw new Error(`Unknown evidence field ${collection}:${id}.${proof.fieldPath}`);
    const key = `${collection}:${id}:${proof.fieldPath}`;
    const previous = merged.get(key);
    if (previous) {
      if (previous.status !== proof.status) throw new Error(`Conflicting evidence status ${key}`);
      previous.sources = uniqueSources([...previous.sources, ...proof.sources]);
    } else merged.set(key, { ...proof, sources: uniqueSources(proof.sources) });
  }
  return [...merged.values()].sort((a, b) =>
    `${a.entity.collection}:${a.entity.id}:${a.fieldPath}`.localeCompare(
      `${b.entity.collection}:${b.entity.id}:${b.fieldPath}`,
      "en",
    ),
  );
}
