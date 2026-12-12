import { sortLabels } from "../omnidex/sort";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display-values";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { CreatureItem, CreatureSeries } from "./model";
import { recordColumns, MembershipCell } from "@/features/omnidex/table-columns";
import {
  TextCell,
  numericColumn,
  textColumn,
  tableLinkClassName,
} from "@/features/wiki-pages/list-page/table-columns";
import { ConceptValues } from "@/features/omnidex/concept-icon";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { View } from "./search";

export type CreaturesRow = CreatureItem | CreatureSeries;

function MemberLinks({ groups, complete }: { groups: CreatureSeries[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.search_series()}
      renderLink={(entry) => (
        <Link
          key={entry.id}
          {...omnidexEntryLocation(entry)}
          state={{ omnidexOrigin: origin }}
          className={tableLinkClassName}
        >
          {entry.name}
        </Link>
      )}
    />
  );
}

export function creaturesTableColumns(
  view: View,
  groups: CreatureSeries[] = [],
): ListColumn<CreaturesRow>[] {
  const common = recordColumns<CreaturesRow>();
  if (view === "series")
    return [
      ...common,

      numericColumn("members", m.label_about_members(), 128, (record) =>
        "creatureIds" in record && record.creatureIds !== null
          ? m.creature_count({ count: record.creatureIds.length })
          : null,
      ),
    ];
  const memberships = indexMembership(groups, (group) => group.creatureIds);
  const complete = groups.every((entry) => entry.creatureIds !== null);
  return [
    ...common,
    textColumn("category", m.category(), 160, (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    textColumn("region", m.label_region(), 160, (record) =>
      "classificationTags" in record ? displayValues(record.region) : null,
    ),
    textColumn("habitat", m.label_habitat(), 160, (record) =>
      "classificationTags" in record ? displayValues(record.habitat) : null,
    ),
    textColumn("activeSeasons", m.label_active_season(), 144, (record) =>
      "classificationTags" in record ? displayValues(record.activeSeasons) : null,
    ),
    ...(["activeTimes", "activeWeather"] as const).map((id) => ({
      id,
      header: id === "activeTimes" ? m.label_active_time() : m.label_active_weather(),
      width: 144,
      cell: (record: CreaturesRow) => {
        const values = "classificationTags" in record && record.habitValues[id];
        return values && values.length ? (
          <ConceptValues values={values} />
        ) : (
          <TextCell value={null} />
        );
      },
    })),
    ...(["min", "max"] as const).map((bound) =>
      numericColumn<CreaturesRow>(bound + "Size", sortLabels[`${bound}Size`](), 156, (record) =>
        "size" in record && record.size
          ? m.creature_size_value({ value: String(record.size[bound]) })
          : null,
      ),
    ),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 240,
      cell: (record) => (
        <MemberLinks groups={memberships.get(record.id) ?? []} complete={complete} />
      ),
    },
  ];
}
