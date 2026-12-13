import type { Dataset } from "@loomix/schema/dataset";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";
import { purchasePriceSummary } from "@/features/omnidex/data/purchase-quotes";
import { readWebsiteView } from "@/features/resources/views";

type Construction = Dataset["construction"];
export type ConstructionView = "roads" | "decalGroups";

export function projectConstruction(data: Construction, index: OmnidexIndex) {
  function entries(view: ConstructionView) {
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
  return { roads: entries("roads"), decalGroups: entries("decalGroups") };
}
export type ConstructionData = ReturnType<typeof projectConstruction>;
export type Pattern = ConstructionData[ConstructionView][number];
export function loadConstruction() {
  return readWebsiteView<ConstructionData>("construction/index");
}
