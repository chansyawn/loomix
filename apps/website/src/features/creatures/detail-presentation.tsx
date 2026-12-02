import { displayValues } from "../omnidex-view";
import { ResourceImage } from "@/ui/resource-image";
import type { CatalogDetailPresentation } from "../omnidex/catalog-detail-presentation";
import { collectionMembers } from "../omnidex/detail-relations";
import { SeriesImage } from "../omnidex/series-image";
import type { CreaturesDetail } from "./detail";
import { conceptField, quantityField, textField } from "../detail-page/field-model";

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
    image: <ResourceImage image={record.image} name={record.name} className="aspect-2/1" eager />,
    classification: record.category,
    fields: [textField("学名", record.scientificName), quantityField("尺寸范围", record.sizeRange)],
    encounterConditions: {
      title: "出没条件",
      fields: [
        textField("地区", displayValues(record.region)),
        textField("栖息地", displayValues(record.habitat)),
        textField("季节", displayValues(record.activeSeasons)),
        conceptField("时段", record.habitValues.activeTimes),
        conceptField("天气", record.habitValues.activeWeather),
      ],
    },
    sections: [],
  };
}
