import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ShopIdSchema } from "./purchase.ts";

const amount = z.uint32().positive();
const price = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("base"), amount }),
  z.strictObject({ kind: z.literal("creatureStars"), amounts: z.tuple([amount, amount, amount]) }),
  z.strictObject({ kind: z.literal("ingredients") }),
]);

export const RecyclePriceSchema = z.strictObject({
  id: z.string().min(1),
  shopId: ShopIdSchema,
  itemId: IdSchema,
  currencyItemId: IdSchema,
  price,
});

export type RecyclePrice = z.infer<typeof RecyclePriceSchema>;
export type RecyclePriceValue = RecyclePrice["price"];
