import type { RecordBuilder } from "../field.ts";
import type { ContentContext } from "../context.ts";
import type { RecordContext } from "./types.ts";
import { evidence } from "./common.ts";
import { localizedLabels } from "../vocabulary.ts";

export function buildClothingItem(
  builder: RecordBuilder,
  context: ContentContext,
  record: RecordContext,
): void {
  const { vocabulary } = context;
  const { main } = record;
  for (const [field, index] of [
    ["attributes.colors", 9],
    ["attributes.materialTags", 11],
    ["attributes.styles", 12],
  ] as const) {
    const keys = vocabulary.tags(main, index);
    builder.put(
      field,
      localizedLabels(keys, vocabulary.translateTag),
      evidence(context, main, index, "GameplayTag → TagUIData → TextMap"),
      keys.length ? "tag_display_unresolved" : "tag_not_configured",
    );
  }
}
