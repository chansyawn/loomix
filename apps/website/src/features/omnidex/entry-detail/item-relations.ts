import type { Dataset } from "@loomix/schema/dataset";
import { itemGiftPreferences } from "@/features/neighbors/view";
import { itemExplorationHints } from "@/features/starsea/view";
import { creatureSpawnSources } from "@/features/starsea/spawns";
import { creatureVignettes } from "@/features/vignettes/view";
import type { OmnidexEntryRow } from "../data/omnidex";
import type { OmnidexDetailData } from "./data";
import { projectFertilizerItem } from "@/features/fertilizer/data";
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
    giftBox: data.giftBoxes.boxes.get(id),
    sourceGiftBoxes: data.giftBoxes.byReward.get(id),
    felling: data.gathering.byTree.get(id),
    gatheringSources: data.gathering.byReward.get(id),
    hangoutSources: data.hangouts.byReward.get(id),
    gifts: itemGiftPreferences(dataset.neighbors, item, tagIndex, image),
    islets: itemExplorationHints(dataset.starsea, id, image),
    creatureSpawns:
      item.kind === "creature"
        ? creatureSpawnSources(dataset.starsea, id, dataset.vignettes.templates, tagIndex)
        : undefined,
    vignettes:
      item.kind === "creature" ? creatureVignettes(dataset.vignettes, id, image) : undefined,
    flowerDyeing:
      item.kind === "plant" && item.plantType === "flower"
        ? flowerDyeingUses(data.flowerDyeing, id)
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
