import type { Dataset } from "@loomix/schema/dataset";
import type {
  CatalogDetailDocument,
  CatalogRelations,
} from "@loomix/schema/website-views/documents";
import { catalogEntryDetail } from "@loomix/schema/website-views/omnidex/entry-detail/catalog-entry-detail";
import type { CatalogDetailData } from "@loomix/schema/website-views/omnidex/entry-detail/data";
import { entryOverview } from "@loomix/schema/website-views/omnidex/entry-detail/entry-overview";
import {
  catalogGameplayUses,
  vignetteGameplayUses,
} from "@loomix/schema/website-views/omnidex/entry-detail/gameplay-uses-model";
import { hairstylePalette } from "@loomix/schema/website-views/omnidex/dress-up/hair-dyeing";
import { isToolSkin } from "@loomix/schema/website-views/omnidex/dress-up/tool-skin";
import { utilityDyeingUses } from "@loomix/schema/website-views/omnidex/miscellaneous/utility-uses";
import { itemGiftPreferences } from "@loomix/schema/website-views/neighbors/view";
import { neighborAvatar } from "@loomix/schema/website-views/neighbors/portrait";
import type { StarseaView } from "@loomix/schema/website-views/starsea/view";
import { creatureVignettes } from "@loomix/schema/website-views/vignettes/view";
import { buildFlowerDyeing } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { flowerDyeingUses } from "@loomix/schema/website-views/tools/hair-dyeing/query";

export function projectCatalogDetails(
  dataset: Dataset,
  data: CatalogDetailData,
  itemExplorationHints: StarseaView["itemExplorationHints"],
) {
  const { index, view } = data;
  const { image, tagIndex } = index;
  const neighbors = new Map(dataset.neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
  const dyeing = buildFlowerDyeing(dataset.hairDyeing, view.ingredientItemsById);

  return (id: number): CatalogDetailDocument => {
    const row = index.byId.get(id);
    if (!row) throw new Error(`Missing catalog entry ${id}`);
    const { record, ...summary } = row;
    const model = catalogEntryDetail(data, id);
    const overview = entryOverview(data, row);
    const acquisitionHints = record.acquisitionHints ?? null;
    if ("memberKind" in record)
      return {
        record: { ...summary, record: { acquisitionHints, memberKind: record.memberKind } },
        model,
        overview,
      };

    const owner =
      record.kind === "neighborOutfit" && record.neighborId !== null
        ? neighbors.get(record.neighborId)
        : undefined;
    const relations: CatalogRelations = {
      gifts: itemGiftPreferences(dataset.neighbors, record, tagIndex, image),
      islets: itemExplorationHints(id),
      vignettes: {
        placements: vignetteGameplayUses(data, record, dataset.vignettes),
        related: record.kind === "creature" ? creatureVignettes(dataset.vignettes, id, image) : [],
      },
    };
    if (record.kind === "utilityItem")
      relations.utilityDyeing = utilityDyeingUses(dataset.hairDyeing, id);
    if (record.kind === "plant" && record.category === "花")
      relations.flowerDyeing = flowerDyeingUses(dyeing, id);
    return {
      record: { ...summary, record: { acquisitionHints, kind: record.kind } },
      model,
      overview,
      owner:
        record.kind === "neighborOutfit"
          ? owner
            ? neighborAvatar(owner, image)
            : null
          : undefined,
      quotes: view.purchaseQuotes.get(id),
      uses: catalogGameplayUses(data, id),
      relations,
      hairDyeing:
        record.kind === "appearance" && record.category === "发型"
          ? hairstylePalette(dataset.hairDyeing, id, image, view.ingredientItemsById)
          : undefined,
      toolSkin: isToolSkin(record) ? true : undefined,
    };
  };
}
