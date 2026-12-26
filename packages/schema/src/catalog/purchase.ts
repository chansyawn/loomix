import { z } from "zod";
import { IdSchema } from "../common/identity.ts";

export const ShopIdSchema = z.enum([
  "glennsGoods",
  "loomixMart",
  "neighborWardrobe",
  "galacticBazaar",
  "giftarium",
]);
const ShopTabSchema = z.strictObject({ id: IdSchema, name: z.string().min(1) });
export const ShopSchema = z.strictObject({
  id: ShopIdSchema,
  name: z.string().min(1),
  tabs: ShopTabSchema.array().min(1).optional(),
});
const amount = z.number().int().nonnegative();
export const PurchasePriceSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("fixed"), amount }),
  z.strictObject({
    kind: z.literal("dailyPurchaseCount"),
    entries: z
      .strictObject({ purchasedToday: amount, amount })
      .array()
      .min(1)
      .refine(
        (entries) =>
          entries.every(
            (entry, index) =>
              index === 0 || entries[index - 1]!.purchasedToday < entry.purchasedToday,
          ),
        "Purchase counts must be strictly increasing",
      ),
  }),
]);
const PurchaseOfferSourceSchema = z.strictObject({
  kind: z.enum(["dailyRefresh", "fixedShelf", "cropSeed"]),
  shopLevel: IdSchema.clone(),
  onDisplay: z.boolean(),
  tabIds: IdSchema.array(),
});
export const PurchaseOfferSchema = z.strictObject({
  id: z.string().min(1),
  shopId: ShopIdSchema.clone(),
  deliveredItemId: IdSchema.clone(),
  currencyItemId: IdSchema.clone(),
  price: PurchasePriceSchema,
  note: z.string().trim().min(1).optional(),
  sources: PurchaseOfferSourceSchema.array().min(1).optional(),
});
export type Shop = z.infer<typeof ShopSchema>;
export type ShopId = z.infer<typeof ShopIdSchema>;
export type ShopTab = z.infer<typeof ShopTabSchema>;
export type PurchaseOffer = z.infer<typeof PurchaseOfferSchema>;
export type PurchaseOfferSource = z.infer<typeof PurchaseOfferSourceSchema>;
export type PurchasePrice = z.infer<typeof PurchasePriceSchema>;
export type PurchaseCatalog = { shops: Shop[]; purchaseOffers: PurchaseOffer[] };

export function purchaseItemIds({ purchaseOffers }: PurchaseCatalog): Set<number> {
  return new Set(purchaseOffers.flatMap((offer) => [offer.deliveredItemId, offer.currencyItemId]));
}
