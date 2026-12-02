import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { ObservedItemOf, SourceProof } from "../../model.ts";
import type { NeighborImageRecords } from "../../neighbor-images/model.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { readRelatedItemDetails } from "./related-item-details.ts";

export function readHouseBlueprints(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  neighborImages: NeighborImageRecords,
  images: Pick<ReturnType<typeof imageCollector>, "need">,
  tagIds: (id: number) => number[],
) {
  const blueprints = groupBy(
    neighborImages.flatMap((neighbor) => neighbor.blueprints),
    ({ itemId }) => itemId,
  );
  const stages = tables.byId(profile.roots.neighborHouseStages);
  const groups = groupBy(tables.rows(profile.roots.neighborHouseItems), (row) => tables.id(row));
  const displays = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const typeField = profile.fields.items.type;
  const blueprintField = profile.fields.neighborHouseBlueprint;
  const ruleId = "client.catalog.neighbor_house_blueprint";
  const proofs: SourceProof[] = [];
  const items = [...blueprints].map(([id, usages]): ObservedItemOf<"neighborHouseBlueprint"> => {
    const item = main.get(id);
    if (!item || tables.uint(item, typeField) !== profile.neighborHouseBlueprintType)
      throw new Error(`Invalid neighbor house blueprint type ${id}`);
    const sources = usages.flatMap(({ stageId }) => {
      const stage = stages.get(stageId);
      const groupId = tables.uint(stage, blueprintField);
      const rows = groupId === null ? undefined : groups.get(groupId);
      const row = rows?.[0];
      if (!stage || rows?.length !== 1 || !row || tables.uint(row, 1) !== id)
        throw new Error(`Invalid house blueprint relation ${stageId}:${id}`);
      return [fieldSource(stage, [0, blueprintField]), fieldSource(row, [0, 1, 2, 3])];
    });
    const object = usages[0]!.large.object;
    const configs = usages.flatMap(({ large }) => {
      if (large.object !== object || !large.configuration.length)
        throw new Error(`Conflicting house blueprint image ${id}`);
      return large.configuration;
    });
    const image = {
      use: images.need(
        { kind: "item", id, field: "image" },
        [{ object, reference: configs[0]!.reference }],
        "illustration",
        configs.map((config) =>
          fieldSource({ root: config.table, rowOffset: config.rowOffset }, [0, config.field]),
        ),
        "configured_resource_missing",
        true,
      ),
    };
    proofs.push({
      owner: "item",
      id,
      field: "kind",
      status: "confirmed",
      sources: [fieldSource(item, [0, typeField]), ...sources],
      ruleId,
      reasonCode: null,
    });
    return {
      ...readRelatedItemDetails(tables, id, item, displays.get(id) ?? [], proofs, ruleId),
      kind: "neighborHouseBlueprint",
      tagIds: tagIds(id),
      image,
    };
  });
  return { items, proofs };
}
