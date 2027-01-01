import { z } from "zod";
import { IdSchema, assertValid } from "../common/identity.ts";
import { validateGameplayTags } from "./validate.ts";

export const GameplayTagSchema = z.strictObject({
  id: IdSchema,
  internalName: z
    .string()
    .min(1)
    .describe("Internal client name shared across languages. Use id to link records."),
  parentId: IdSchema.nullable(),
  displayName: z
    .string()
    .min(1)
    .nullable()
    .describe(
      "Localized label. Loomix may supply a translation when the client has none. Null means no label is available.",
    ),
  displayNameSupplemented: z
    .literal(true)
    .optional()
    .describe(
      "Present only when Loomix supplied this language's displayName. An unmarked, non-null name comes from the client.",
    ),
});
export const GameplayTagsSchema = z.strictObject({ tags: GameplayTagSchema.array() });
export type GameplayTag = z.infer<typeof GameplayTagSchema>;
export type GameplayTags = z.infer<typeof GameplayTagsSchema>;
export function parseGameplayTags(input: unknown): GameplayTags {
  const document = GameplayTagsSchema.parse(input);
  assertValid(validateGameplayTags(document.tags));
  return document;
}
export const tagLabel = (tag: GameplayTag): string => tag.displayName ?? tag.internalName;
export { createGameplayTagIndex } from "./query.ts";
export type { GameplayTagIndex } from "./query.ts";
export function fertilizerUseTags(index: import("./query.ts").GameplayTagIndex) {
  const root = index.findByName("肥料袋");
  return new Set(
    root
      ? index
          .subtree(root.id)
          .filter((tag) => ["增产肥", "提质肥", "缩时肥"].includes(tag.internalName))
          .map((tag) => tag.id)
      : [],
  );
}
export { validateGameplayTags } from "./validate.ts";
