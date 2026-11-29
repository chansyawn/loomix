import { furnitureSize } from "../model.ts";
import type { RecordBuilder } from "../field.ts";
import type { ContentContext } from "../context.ts";
import type { RecordContext } from "./types.ts";
import { evidence } from "./common.ts";
import { localizedLabels } from "../vocabulary.ts";

export function buildFurnitureItem(
  builder: RecordBuilder,
  context: ContentContext,
  record: RecordContext,
): void {
  const { tables, vocabulary } = context;
  const { main } = record;
  for (const [field, index] of [
    ["attributes.colors", 9],
    ["attributes.materials", 11],
  ] as const) {
    const keys = vocabulary.tags(main, index);
    builder.put(
      field,
      localizedLabels(keys, vocabulary.translateTag),
      evidence(context, main, index, "GameplayTag → TagUIData → TextMap"),
      keys.length ? "tag_display_unresolved" : "tag_not_configured",
    );
  }

  const direct = new Set(vocabulary.tags(main, 6));
  let matches = vocabulary.furnitureTypes.filter((row) =>
    vocabulary.tags(row, 5).some((tag) => direct.has(tag)),
  );
  if (!matches.length)
    matches = vocabulary.furnitureTypes.filter((row) =>
      vocabulary.tags(row, 3).some((tag) => direct.has(tag)),
    );
  const labels = [
    ...new Set(
      matches
        .map((row) => {
          const prefix = tables.text(row, 2);
          const label = tables.text(row, 4);
          return prefix && label ? `${prefix}·${label}` : null;
        })
        .filter((label): label is string => Boolean(label)),
    ),
  ];
  builder.put(
    "attributes.type",
    labels.length === 1 ? labels[0] : null,
    matches.map((row) => evidence(context, row, [2, 3, 4, 5], undefined, [2, 4])),
    "type_filter_unmatched_or_ambiguous",
  );

  const sizes = [
    ...new Set(
      vocabulary
        .tags(main, 14)
        .map(furnitureSize)
        .filter((size): size is string => Boolean(size)),
    ),
  ];
  builder.put(
    "attributes.size",
    sizes.length === 1 ? sizes[0] : null,
    evidence(context, main, 14),
    "size_tag_missing_or_ambiguous",
  );
}
