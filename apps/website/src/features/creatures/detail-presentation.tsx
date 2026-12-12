import { creatureSizeLabel } from "./size";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display-values";
import { ResourceImage } from "@/features/resources/resource-image";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/omnidex-detail-presentation";
import { collectionMembers } from "@/features/omnidex/detail-relations";
import { SeriesImage } from "@/features/omnidex/series-image";
import type { CreaturesDetail } from "./detail";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { conceptField } from "@/features/omnidex/concept-icon";

export function creaturesDetailPresentation(detail: CreaturesDetail): OmnidexDetailPresentation {
  if (detail.kind === "series") {
    const { record, items } = detail;
    return {
      image: (
        <SeriesImage
          name={record.name}
          image={record.image}
          memberIds={record.creatureIds}
          items={items ?? []}
          eager
        />
      ),
      ...collectionMembers("creature", items),
    };
  }
  const { record } = detail;
  return {
    image: <ResourceImage image={record.image} alt={record.name} className="aspect-2/1" eager />,
    fields: [
      quantityField(m.creature_size_range(), creatureSizeLabel(record.size)),
      textField(m.scientific_name(), record.scientificName),
    ],
    sourceFields: [
      { ...textField(m.label_region(), displayValues(record.region)), startRow: true },
      textField(m.label_habitat(), displayValues(record.habitat)),
    ],
    encounterConditions: {
      title: m.encounter_locations(),
      fields: [
        {
          ...textField(m.label_active_season(), displayValues(record.activeSeasons)),
          startRow: true,
        },
        conceptField(m.label_active_time(), record.habitValues.activeTimes),
        conceptField(m.label_active_weather(), record.habitValues.activeWeather),
      ],
    },
    sections: [],
  };
}
