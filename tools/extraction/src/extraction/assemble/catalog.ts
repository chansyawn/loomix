import type { Catalog, InspoBox, Item } from "@loomix/schema/catalog";
import { purchaseItemIds, recipeSlotItemIds } from "@loomix/schema/catalog";
import type { ImageRef } from "@loomix/schema/assets";
import type { CatalogObservation, ClientReadRecords } from "../model.ts";

export function assembleCatalog(
  observed: CatalogObservation,
  rewards: ClientReadRecords["rewards"],
  image: (use: string | null, collection: string, id: number, field: string) => ImageRef | null,
  ingredientIds: readonly number[],
  referencedItemIds: readonly number[],
  acquisitionHints: (
    collection: "catalog.items" | "catalog.collections",
    id: number,
  ) => string[] | null,
): Catalog {
  const items: Item[] = observed.items.map((item): Item => {
    const art =
      (item.kind === "reference" || item.kind === "appearanceUnlockCard") && !item.image
        ? null
        : image(item.image?.use ?? null, "catalog.items", item.id, "image");
    if (item.kind === "lucaFruit")
      return {
        ...item,
        image: art,
        preview: image(item.preview?.use ?? null, "catalog.items", item.id, "preview"),
        acquisitionHints: acquisitionHints("catalog.items", item.id),
      };
    if (item.kind === "inspoCard") {
      const background = image(
        item.front.background?.use ?? null,
        "catalog.items",
        item.id,
        "front.background",
      );
      if (background && background.variant !== "card-background")
        throw new Error(`Invalid creation card background ${item.id}`);
      return {
        ...item,
        front: {
          background: background && { assetId: background.assetId, variant: "card-background" },
        },
        image: art,
        acquisitionHints: acquisitionHints("catalog.items", item.id),
      };
    }
    if (item.kind === "reference") return { ...item, image: art };
    if (item.kind === "appearanceUnlockCard" || item.kind === "cookingRecipeItem") {
      const { front, ...rest } = item;
      const hints = acquisitionHints("catalog.items", item.id);
      if (rest.kind === "appearanceUnlockCard" && !front)
        return { ...rest, image: art, front: null, acquisitionHints: hints };
      const background = image(
        front?.background.use ?? null,
        "catalog.items",
        item.id,
        "front.background",
      );
      if (background?.variant !== "card-background")
        throw new Error(`Missing ${item.kind} background ${item.id}`);
      return {
        ...rest,
        front: { background: { ...background, variant: background.variant } },
        image: art,
        acquisitionHints: hints,
      };
    }
    return { ...item, image: art, acquisitionHints: acquisitionHints("catalog.items", item.id) };
  });
  const completion = new Map(rewards.collections.map((row) => [row.id, row.completionRewards]));
  const collections = observed.collections.map((entry) => ({
    completionRewards: completion.get(entry.id) ?? [],
    ...entry,
    image: image(entry.image?.use ?? null, "catalog.collections", entry.id, "image"),
    flowerBreeding: null,
    ...(entry.memberKind === "furniture" || entry.memberKind === "clothing"
      ? { acquisitionHints: acquisitionHints("catalog.collections", entry.id) }
      : {}),
  }));
  const inspoBoxes = observed.inspoBoxes.map((entry): InspoBox => {
    const art = image(entry.image?.use ?? null, "catalog.inspoBoxes", entry.id, "image");
    if (art !== null && art.variant !== "illustration")
      throw new Error(`Invalid creation card set image ${entry.id}`);
    return { ...entry, image: art && { assetId: art.assetId, variant: "illustration" } };
  });
  const formal = new Set(
    [...items.filter((item) => item.kind !== "reference"), ...collections].map((entry) => entry.id),
  );
  const references = new Set([
    ...ingredientIds,
    ...referencedItemIds,
    ...purchaseItemIds(observed),
    ...observed.sellPrices.map(({ currencyItemId }) => currencyItemId),
  ]);
  for (const item of items) {
    if (item.kind === "dish")
      for (const id of item.cookingRecipe?.slots.flatMap(recipeSlotItemIds) ?? [])
        references.add(id);
    if (item.kind === "inspoCard")
      for (const material of item.craftingRecipe.craftingMaterials ?? [])
        references.add(material.itemId);
    if (item.kind === "plant") for (const drop of item.drops ?? []) references.add(drop.itemId);
    if (item.kind === "neighborOutfit" && item.playerItemId !== null)
      references.add(item.playerItemId);
  }
  const available = new Map(items.map((item) => [item.id, item]));
  for (const id of references)
    if (!available.has(id) && !formal.has(id)) throw new Error(`Missing reference identity ${id}`);
  const selectedItems = items
    .filter(
      (item) => item.kind !== "reference" || (references.has(item.id) && !formal.has(item.id)),
    )
    .sort((a, b) => a.id - b.id);
  return {
    categoryRewards: rewards.categoryRewards,
    rewardDisplays: rewards.displays.map((entry) => ({
      ...entry,
      image: image(entry.image?.use ?? null, "catalog.rewardDisplays", entry.id, "image"),
    })),
    shops: observed.shops,
    purchaseOffers: observed.purchaseOffers,
    sellPrices: observed.sellPrices,
    items: selectedItems,
    collections: collections.sort((a, b) => a.id - b.id),
    inspoBoxes: inspoBoxes.sort((a, b) => a.id - b.id),
  };
}
