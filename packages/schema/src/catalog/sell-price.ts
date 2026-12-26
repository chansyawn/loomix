import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ShopIdSchema } from "./purchase.ts";

export const CookingMasterySchema = z.strictObject({
  id: IdSchema,
  saleBonusBasisPoints: z.uint32().nullable(),
});

const amount = z.uint32().positive();
const price = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("base"), amount }),
  z.strictObject({ kind: z.literal("creatureStars"), amounts: z.tuple([amount, amount, amount]) }),
  z.strictObject({ kind: z.literal("ingredients") }),
]);

export const SellPriceSchema = z.strictObject({
  id: z.string().min(1),
  shopId: ShopIdSchema,
  itemId: IdSchema,
  currencyItemId: IdSchema,
  price,
});

export type SellPrice = z.infer<typeof SellPriceSchema>;
export type SellPriceValue = SellPrice["price"];
