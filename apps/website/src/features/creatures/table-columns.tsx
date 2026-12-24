import { m } from "@/paraglide/messages.js";
import { OverflowText } from "@/ui/components/overflow-text";
import { ConceptIcon } from "@/features/omnidex/display/concept-icon";
import { indexCollectionMembers } from "@/features/omnidex/data/membership";
import {
  collectionMembersColumn,
  memberCountColumn,
  membershipColumn,
} from "@/features/omnidex/collection-columns";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  MissingCell,
  numericColumn,
  textColumn,
  textListColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import type { CreaturesData } from "./data";
import type { CreatureItem, CreatureSeries } from "./model";
import type { View } from "./search";
import { createCreatureSeriesPreview } from "./series-preview";
import { creatureSizeLabel } from "./size";

export type CreaturesRow = CreatureItem | CreatureSeries;

function habitColumn(
  id: keyof CreatureItem["habitValues"],
  header: string,
): ListColumn<CreaturesRow> {
  return {
    id,
    header,
    width: "attribute",
    cell: (record) => {
      const values = "habitValues" in record ? record.habitValues[id] : [];
      if (!values.length) return <MissingCell />;
      return (
        <OverflowText fullText={values.map(({ label }) => label).join(m.list_separator())}>
          {values.map(({ icon, label }, index) => (
            <span key={label}>
              {index > 0 && m.list_separator()}
              {icon && <ConceptIcon icon={icon} className="me-1" />}
              {label}
            </span>
          ))}
        </OverflowText>
      );
    },
  };
}

export function creaturesTableColumns(
  view: View,
  data?: CreaturesData,
  preview = createCreatureSeriesPreview(data?.items ?? []),
): ListColumn<CreaturesRow>[] {
  if (view === "series") {
    const members = indexCollectionMembers(
      data?.series ?? [],
      (group) => group.creatureIds,
      data?.items ?? [],
    );
    return [
      omnidexNameColumn<CreaturesRow>({
        fallbackImage: (row) =>
          "creatureIds" in row ? preview(row).images.find(Boolean) : undefined,
      }),
      memberCountColumn((row) => ("creatureIds" in row ? row.creatureIds?.length : null)),
      textColumn("category", m.category(), "attribute", (row) =>
        "creatureIds" in row ? preview(row).category : null,
      ),
      collectionMembersColumn("creature", { status: "ready", value: members }),
    ];
  }
  return [
    omnidexNameColumn<CreaturesRow>(),
    textListColumn("habitat", m.label_habitat(), "attribute", (row) =>
      "habitat" in row ? row.habitat : null,
    ),
    textListColumn("region", m.label_region(), "relation", (row) =>
      "region" in row ? row.region : null,
    ),
    textListColumn("activeSeasons", m.label_active_season(), "attribute", (row) =>
      "activeSeasons" in row ? row.activeSeasons : null,
    ),
    habitColumn("activeTimes", m.label_active_time()),
    habitColumn("activeWeather", m.label_active_weather()),
    {
      ...numericColumn<CreaturesRow>("minSize", m.minimum_short(), "relation", (row) =>
        "size" in row ? creatureSizeLabel(row.size) : null,
      ),
      companion: { id: "maxSize", header: m.maximum_short(), separator: "/", group: m.size() },
    },
    textColumn("category", m.category(), "attribute", (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    membershipColumn("creature", data?.series ?? [], (group) => group.creatureIds),
  ];
}
