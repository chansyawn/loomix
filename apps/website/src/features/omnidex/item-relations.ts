import type { createResourceReader } from "@/infrastructure/resources";
import { readNeighborDocument } from "../neighbors/data";
import { itemGiftPreferences } from "../neighbors/view";
import { readStarseaDocument } from "../starsea/data";
import { itemExplorationHints } from "../starsea/view";
import { readVignetteTemplates } from "../vignettes/data";
import { creatureVignettes } from "../vignettes/view";
import type { CatalogEntryRow, OmnidexCatalog } from "./catalog";
import { vignetteGameplayUses } from "./gameplay-uses-model";
import { readHairDyeingData } from "../clothing/hair-dyeing";
import { buildFlowerDyeing } from "../topics/hair-dyeing/model";
import { flowerDyeingUses } from "../topics/hair-dyeing/query";
import { utilityDyeingUses } from "../miscellaneous/utility-uses";

export function itemRelationReaders(
  read: ReturnType<typeof createResourceReader>,
  data: OmnidexCatalog,
  item: Extract<CatalogEntryRow["record"], { kind: string }>,
) {
  return {
    utilityDyeing:
      item.kind === "utilityItem"
        ? async () => utilityDyeingUses(await readHairDyeingData(read), item.id)
        : undefined,
    flowerDyeing:
      item.kind === "plant" && item.category === "花"
        ? async () => {
            const rules = await readHairDyeingData(read);
            return flowerDyeingUses(
              buildFlowerDyeing(rules, data.view.ingredientItemsById),
              item.id,
            );
          }
        : undefined,
    gifts: async () =>
      itemGiftPreferences(await readNeighborDocument(read), item, data.tagIndex, data.image),
    islets: async () => itemExplorationHints(await readStarseaDocument(read), item.id, data.image),
    vignettes: async () => {
      const templates = await readVignetteTemplates(read);
      return {
        placements: vignetteGameplayUses(data, item, templates),
        related: item.kind === "creature" ? creatureVignettes(templates, item.id, data.image) : [],
      };
    },
  };
}

export type ItemRelationReaders = ReturnType<typeof itemRelationReaders>;
