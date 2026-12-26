import type { Dataset } from "@loomix/schema/dataset";
import type { Catalog } from "@loomix/schema/catalog";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";
import { purchasePriceSummary } from "@/features/omnidex/data/purchase-quotes";
import { loadPageView } from "@/features/resources/page-view";
import { loadNeighborDirectory } from "@/features/neighbors/data";

type Construction = Dataset["construction"];
export type ConstructionView = "roads" | "decalGroups" | "lucaFruits";

export function withDecalCovers(catalog: Catalog, groups: Construction["decalGroups"]): Catalog {
  const covers = new Map(groups.map(({ unlockItemId, image }) => [unlockItemId, image]));
  return {
    ...catalog,
    items: catalog.items.map((item) =>
      item.kind === "decalGroupUnlock" ? { ...item, image: covers.get(item.id) ?? null } : item,
    ),
  };
}

export function projectConstruction(data: Construction, index: OmnidexIndex) {
  function entries(view: Exclude<ConstructionView, "lucaFruits">) {
    return data[view].map(({ id, name, image, unlockItemId }) => {
      const item = unlockItemId === null ? null : index.byId.get(unlockItemId);
      const quotes = item && index.indexes.purchaseQuotes.get(item.id);
      const decals =
        view === "roads"
          ? []
          : data.decals
              .filter((decal) => decal.groupId === id)
              .map((decal) => ({
                id: decal.id,
                name: decal.name,
                image: index.image(decal.image),
              }));
      return {
        id,
        name,
        view,
        unlockItemId,
        image: index.image(image) ?? item?.image ?? null,
        rarity: item?.rarity ?? null,
        aliases: item && item.name !== name ? [item.name] : undefined,
        shops: quotes?.map(({ id, name }) => ({ id, name })) ?? [],
        price: purchasePriceSummary(quotes ?? undefined),
        decals,
      };
    });
  }
  const lucaFruits = index.catalog.items
    .filter((item) => item.kind === "lucaFruit")
    .map((item) => ({
      ...index.indexes.base(item),
      position: item.position,
      positionName: item.positionName,
      source: item.source,
      sourceHint: item.sourceHint,
      preview: index.image(item.preview),
      neighborId: item.neighborId,
    }));
  return { roads: entries("roads"), decalGroups: entries("decalGroups"), lucaFruits };
}
export type ConstructionData = ReturnType<typeof projectConstruction>;
export type Pattern = ConstructionData["roads" | "decalGroups"][number];
export type LucaFruit = ConstructionData["lucaFruits"][number];

export function loadConstruction() {
  return loadPageView<ConstructionData>("construction/index");
}

export async function loadConstructionPage(view: ConstructionView) {
  const [main, neighbors] = await Promise.all([
    loadConstruction(),
    view === "lucaFruits" ? loadNeighborDirectory().catch(() => undefined) : undefined,
  ]);
  return { main, neighbors };
}
