import type { PlantSeries } from "./model";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";

export function plantSeriesFields(record: PlantSeries): DetailField[] {
  const { summary } = record;
  const fields: DetailField[] = [textField("产区", summary.galaxies.join("、"))];
  if (summary.flowerColors.length)
    fields.push({
      kind: "tags",
      label: "花色",
      value: summary.flowerColors.map((name) => ({ key: name, name })),
    });
  return fields;
}
