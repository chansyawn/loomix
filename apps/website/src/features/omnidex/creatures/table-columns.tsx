import {
  TextCell,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { ConceptIcon } from "../concept-icon";
import { recordColumns } from "../table-columns";
import type { CreatureItem, CreatureSeries } from "./model";
import type { View } from "./search";

export type CreaturesRow = CreatureItem | CreatureSeries;

export function creaturesTableColumns(view: View) {
  if (view === "series")
    return recordColumns<CreaturesRow>(
      textColumn(
        "members",
        "成员数量",
        128,
        (row) => ("creatureIds" in row ? row.creatureIds?.length : null),
        { sortable: true },
      ),
    );
  return recordColumns<CreaturesRow>(
    textColumn("category", "分类", 112, (row) => ("category" in row ? row.category : null)),
    textColumn("habitat", "栖息地", 160, (row) =>
      "category" in row ? row.habitat?.join("、") : null,
    ),
    textColumn("activeSeasons", "出没季节", 144, (row) =>
      "category" in row ? row.activeSeasons?.join("、") : null,
    ),
    ...(
      [
        ["activeTimes", "出没时段"],
        ["activeWeather", "出没天气"],
      ] as const
    ).map(([id, header]): ListColumn<CreaturesRow> => {
      const valuesFor = (row: CreaturesRow) => ("category" in row ? row.habitValues[id] : []);
      const labelFor = (row: CreaturesRow) =>
        valuesFor(row)
          .map(({ label }) => label)
          .join("、");
      return {
        id,
        header,
        width: 144,
        value: labelFor,
        cell: (row) => {
          const values = valuesFor(row);
          return values.length ? (
            <span className="block truncate" title={labelFor(row)}>
              {values.map(({ label, icon }, index) => (
                <span key={label}>
                  {index > 0 && "、"}
                  <ConceptIcon icon={icon} /> {label}
                </span>
              ))}
            </span>
          ) : (
            <TextCell value={null} />
          );
        },
      };
    }),
  );
}
