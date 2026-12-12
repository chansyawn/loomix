import type { Dataset } from "@loomix/schema/dataset";
import { itemGiftPreferences } from "../../neighbors/view";
import { itemExplorationHints } from "../../starsea/view";
import { creatureVignettes } from "../../vignettes/view";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";
import { vignetteGameplayUses } from "./gameplay-uses-model";
import { projectFertilizerItem } from "@/features/fertilizer/data";
import { buildFlowerDyeing } from "@/features/hair-dyeing/model";
import { flowerDyeingUses } from "@/features/hair-dyeing/query";
import { utilityDyeingUses } from "@/features/miscellaneous/utility-uses";

export function projectItemRelations(
  dataset: Dataset,
  data: OmnidexDetailData,
  item: Extract<OmnidexEntryRow["record"], { kind: string }>,
) {
  const { id } = item;
  const { image, tagIndex } = data.index;
  return {
    gifts: itemGiftPreferences(dataset.neighbors, item, tagIndex, image),
    islets: itemExplorationHints(dataset.starsea, id, image),
    vignettes: {
      placements: vignetteGameplayUses(data, item, dataset.vignettes),
      related: item.kind === "creature" ? creatureVignettes(dataset.vignettes, id, image) : [],
    },
    flowerDyeing:
      item.kind === "plant" && item.plantType === "flower"
        ? flowerDyeingUses(
            buildFlowerDyeing(dataset.hairDyeing, data.view.ingredientItemsById, tagIndex),
            id,
          )
        : undefined,
    fertilizer: projectFertilizerItem(
      dataset.fertilizerBlend,
      id,
      () => data.index.indexes.icons.fertilizer,
    ),
    utilityDyeing:
      item.kind === "utilityItem" ? utilityDyeingUses(dataset.hairDyeing, id) : undefined,
  };
}
