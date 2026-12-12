import type { Catalog } from "@loomix/schema/catalog";
import type { HairDyeing } from "@loomix/schema/hair-dyeing";
import { indexListedItems } from "@/features/omnidex/data/listed-items";

export function utilityDyeingUses(data: HairDyeing, id: number) {
  return data.colorGroups.flatMap(({ id: groupId, name, unlock }) =>
    (["unlockCost", "dyeCost"] as const).flatMap((field) => {
      const cost = unlock[field];
      return cost?.itemId === id ? [{ groupId, name, field, quantity: cost.quantity }] : [];
    }),
  );
}

export function utilityPaymentShops({ items, shops, purchaseOffers }: Catalog, id: number) {
  const listedById = indexListedItems(items);
  const shopIds = new Set(
    purchaseOffers.flatMap(({ currencyItemId, deliveredItemId, shopId }) =>
      currencyItemId === id && listedById.has(deliveredItemId) ? [shopId] : [],
    ),
  );
  return shops.filter(({ id }) => shopIds.has(id));
}
