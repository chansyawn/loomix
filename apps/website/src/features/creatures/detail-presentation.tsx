import { creatureGuides } from "./guides";
import { creatureSizeLabel } from "./size";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import type { OmnidexDetailPresentation } from "@/features/omnidex/entry-detail/presentation";
import { collectionMembers } from "@/features/omnidex/entry-detail/relation-fields";
import type { CreaturesDetail } from "./detail";
import { quantityField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { conceptField } from "@/features/omnidex/display/concept-icon";

export function creaturesDetailPresentation(detail: CreaturesDetail): OmnidexDetailPresentation {
  if (detail.kind === "series") return collectionMembers("creature", detail.items);
  const { record } = detail;
  return {
    fields: [
      quantityField(m.creature_size_range(), creatureSizeLabel(record.size)),
      textField(m.scientific_name(), record.scientificName),
    ],
    sourceGuides: creatureGuides(record),
    sourceFields: [
      textField(m.label_region(), displayValues(record.region)),
      textField(m.label_habitat(), displayValues(record.habitat)),
      textField(m.label_active_season(), displayValues(record.activeSeasons)),
      conceptField(m.label_active_time(), record.habitValues.activeTimes),
      conceptField(m.label_active_weather(), record.habitValues.activeWeather),
    ],
    sections: [],
  };
}
