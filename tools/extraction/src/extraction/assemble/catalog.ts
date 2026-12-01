import type { Catalog, InspoBox, Item } from "@loomix/schema/catalog";
import { purchaseItemIds, recipeSlotItemIds } from "@loomix/schema/catalog";
import type { ImageRef } from "@loomix/schema/assets";
import type { CatalogObservation } from "../model.ts";

export function assembleCatalog(
  observed: CatalogObservation,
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
      item.kind === "reference" && !item.image
        ? null
        : image(item.image?.use ?? null, "catalog.items", item.id, "image");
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
    if (item.kind === "reference" || item.kind === "cookingRecipeItem") {
      const { front, ...rest } = item;
      if (!front && rest.kind === "reference") return { ...rest, image: art };
      const background = image(
        front?.background.use ?? null,
        "catalog.items",
        item.id,
        "front.background",
      );
      if (background?.variant !== "card-background")
        throw new Error(`Missing ${item.kind} background ${item.id}`);
      if (rest.kind === "reference")
        return {
          ...rest,
          front: { background: { ...background, variant: background.variant } },
          image: art,
        };
      return {
        ...rest,
        front: { background: { ...background, variant: background.variant } },
        image: art,
        acquisitionHints: acquisitionHints("catalog.items", item.id),
      };
    }
    return { ...item, image: art, acquisitionHints: acquisitionHints("catalog.items", item.id) };
  });
  const collections = observed.collections.map((entry) => ({
    ...entry,
    image: image(entry.image?.use ?? null, "catalog.collections", entry.id, "image"),
    flowerHybridization: null,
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
  ]);
  for (const item of items) {
    if (item.kind === "dish")
      for (const id of item.cooking?.slots.flatMap(recipeSlotItemIds) ?? []) references.add(id);
    if (item.kind === "inspoCard")
      for (const material of item.recipe.materials ?? []) references.add(material.itemId);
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
    .map((item) =>
      item.kind === "reference" && item.unlocksAppearanceId !== undefined
        ? { ...item, acquisitionHints: acquisitionHints("catalog.items", item.id) }
        : item,
    )
    .sort((a, b) => a.id - b.id);
  return {
    shops: observed.shops,
    purchaseOffers: observed.purchaseOffers,
    items: selectedItems,
    collections: collections.sort((a, b) => a.id - b.id),
    inspoBoxes: inspoBoxes.sort((a, b) => a.id - b.id),
  };
}
