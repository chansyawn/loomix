import { profile } from "../../../../profile.ts";
import type { RecordBuilder } from "../field.ts";
import type { ContentContext } from "../context.ts";
import type { RecordContext } from "./types.ts";
import { evidence } from "./common.ts";
import { creatureSizeRange, splitTags } from "../model.ts";
import { localizedLabels } from "../vocabulary.ts";

export function buildCreatureItem(
  builder: RecordBuilder,
  context: ContentContext,
  record: RecordContext,
): void {
  const { tables, vocabulary } = context;
  const { ui, id } = record;
  for (const [field, index] of [
    ["attributes.region", profile.fields.ui.region],
    ["attributes.habitat", profile.fields.ui.habitat],
    ["attributes.activeTimes", profile.fields.ui.times],
    ["attributes.activeWeather", profile.fields.ui.weather],
  ] as const)
    builder.put(
      field,
      vocabulary.renderDisplay(tables.string(ui, index)),
      evidence(context, ui, index, "display key → localized TextMap"),
      "display_key_missing_or_unresolved",
    );

  const seasonField = profile.fields.ui.seasons;
  const seasonKeys = splitTags(tables.string(ui, seasonField));
  builder.put(
    "attributes.activeSeasons",
    localizedLabels(seasonKeys, vocabulary.renderDisplay),
    evidence(context, ui, seasonField, "display key → localized TextMap"),
    seasonKeys.length ? "display_key_unresolved" : "display_key_not_configured",
  );
  const scale = vocabulary.scales.get(id);
  const min = tables.uint(scale, 4);
  const max = tables.uint(scale, 5);
  const multiplier = tables.float(scale, 6);
  builder.put(
    "attributes.sizeRange",
    creatureSizeRange(min, max, multiplier),
    evidence(
      context,
      scale,
      [3, 4, 5, 6],
      "Multiply table 132.4/5 by 132.6; 132.3 is not part of the displayed size range",
    ),
    "creature_size_configuration_missing",
  );
}
