import { hasCatalogItemDetail, type Catalog } from "@loomix/schema/catalog";
import type { HairDyeing } from "@loomix/schema/hair-dyeing";

export function utilityDyeingUses(data: HairDyeing, id: number) {
  return data.colorGroups.flatMap(({ id: groupId, name, unlock }) =>
    (["unlockCost", "dyeCost"] as const).flatMap((field) => {
      const cost = unlock[field];
      return cost?.itemId === id ? [{ groupId, name, field, quantity: cost.quantity }] : [];
    }),
  );
}

export function utilityPaymentUses({ items, shops, purchaseOffers }: Catalog, id: number) {
  const itemsById = new Map(items.map((item) => [item.id, item]));
  return shops.flatMap((shop) => {
    const offers = purchaseOffers.flatMap((offer) => {
      if (offer.shopId !== shop.id || offer.currencyItemId !== id) return [];
      const item = itemsById.get(offer.deliveredItemId);
      if (!item) throw new Error(`Missing offer delivery ${offer.id}`);
      return [
        {
          id: offer.id,
          item: { id: item.id, name: item.name, browsable: hasCatalogItemDetail(item) },
          price: offer.price,
          note: offer.note,
        },
      ];
    });
    return offers.length ? [{ shop, offers }] : [];
  });
}
