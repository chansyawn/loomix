import { m } from "@/paraglide/messages.js";
import type { PlantSeries } from "./model";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";

export function plantSeriesFields(record: PlantSeries): DetailField[] {
  const { summary } = record;
  const fields: DetailField[] = [
    textField(
      m.label_growing_region(),
      summary.galaxies.map(({ label }) => label).join(m.list_separator()),
    ),
  ];
  if (summary.flowerColors.length)
    fields.push({
      kind: "tags",
      label: m.label_flower_color(),
      value: summary.flowerColors.map(({ value, label }) => ({ key: value, name: label })),
    });
  return fields;
}
