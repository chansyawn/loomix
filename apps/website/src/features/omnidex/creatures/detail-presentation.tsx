import { creatureSizeLabel } from "./size";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "../display-values";
import { ResourceImage } from "@/features/resources/resource-image";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import { collectionMembers } from "../detail-relations";
import { SeriesImage } from "../series-image";
import type { CreaturesDetail } from "./detail";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { conceptField } from "@/features/omnidex/concept-icon";

export function creaturesDetailPresentation(detail: CreaturesDetail): CatalogDetailPresentation {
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
      quantityField("尺寸范围", creatureSizeLabel(record.size)),
      textField("学名", record.scientificName),
    ],
    sourceFields: [
      { ...textField("地区", displayValues(record.region)), startRow: true },
      textField("栖息地", displayValues(record.habitat)),
    ],
    encounterConditions: {
      title: m.encounter_locations(),
      fields: [
        { ...textField("季节", displayValues(record.activeSeasons)), startRow: true },
        conceptField("时段", record.habitValues.activeTimes),
        conceptField("天气", record.habitValues.activeWeather),
      ],
    },
    sections: [],
  };
}
