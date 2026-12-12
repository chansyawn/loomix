import type { Dataset } from "@loomix/schema/dataset";
import { itemGiftPreferences } from "../../neighbors/view";
import { itemExplorationHints } from "../../starsea/view";
import { creatureVignettes } from "../../vignettes/view";
import type { CatalogEntryRow } from "../data/catalog";
import type { CatalogDetailData } from "./data";
import { vignetteGameplayUses } from "./gameplay-uses-model";
import { projectFertilizerItem } from "../../tools/fertilizer/data";
import { buildFlowerDyeing } from "../../tools/hair-dyeing/model";
import { flowerDyeingUses } from "../../tools/hair-dyeing/query";
import { utilityDyeingUses } from "../miscellaneous/utility-uses";

export function projectItemRelations(
  dataset: Dataset,
  data: CatalogDetailData,
  item: Extract<CatalogEntryRow["record"], { kind: string }>,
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
