import { profile } from "../../../../profile.ts";
import type { RecordBuilder } from "../field.ts";
import type { ContentContext } from "../context.ts";
import type { RecordContext } from "./types.ts";
import { evidence } from "./common.ts";
import { splitTags } from "../model.ts";
import { localizedLabels } from "../vocabulary.ts";

export function buildCreatureItem(
  builder: RecordBuilder,
  context: ContentContext,
  record: RecordContext,
): void {
  const { tables, vocabulary } = context;
  const { ui } = record;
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
}
