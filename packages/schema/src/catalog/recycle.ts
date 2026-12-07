import { z } from "zod";
import { IdSchema } from "../common/identity.ts";

const amount = z.uint32().positive();
const gelianPrice = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("base"), amount }),
  z.strictObject({ kind: z.literal("creatureStars"), amounts: z.tuple([amount, amount, amount]) }),
  z.strictObject({ kind: z.literal("ingredients") }),
]);

export const RecyclePriceSchema = z
  .strictObject({
    itemId: IdSchema,
    gelian: gelianPrice.optional(),
    neighborWardrobe: amount.optional(),
  })
  .refine((price) => price.gelian !== undefined || price.neighborWardrobe !== undefined, {
    message: "At least one recycle channel is required",
  });

export type RecyclePrice = z.infer<typeof RecyclePriceSchema>;
