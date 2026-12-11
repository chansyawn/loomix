import type { ContentContext } from "./context.ts";
import type { NeighborOutfit } from "../neighbors/types.ts";
import type { ImageUse, ObservedItemOf, SourceProof } from "../../model.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import { readCatalogMetadata } from "./metadata/read.ts";
import { localizedSources } from "./collection/evidence.ts";
import { profile } from "../../../profile.ts";

export function readOutfits(
  context: Pick<ContentContext, "tables" | "main" | "gameplayTags">,
  outfits: readonly NeighborOutfit[],
  sourcesById: ReadonlyMap<number, EvidenceSource[]>,
  image: (reference: string, id: number) => ImageUse | null,
) {
  const { tables } = context;
  if (!outfits.length) return { items: [], proofs: [] };
  const metadata = readCatalogMetadata(tables, context.gameplayTags.index);
  const outfitRows = tables.byId(profile.roots.neighborOutfits);
  const proofs: SourceProof[] = [];
  const items = outfits.map((outfit): ObservedItemOf<"neighborOutfit"> => {
    const rows = tables.rows(profile.roots.ui).filter((row) => tables.id(row) === outfit.id);
    const qualities = rows.map((row) => tables.uint(row, 15, 0));
    if (new Set(qualities).size > 1)
      throw new Error(`Conflicting neighbor outfit qualities ${outfit.id}`);
    const use = image(outfit.imagePath, outfit.id);
    if (!use) throw new Error(`Missing neighbor outfit image ${outfit.id}`);
    const tags = metadata.record(outfit.id);
    const targetId = outfit.playerItemId;
    const sourceRow = outfitRows.get(outfit.id)!;
    const playerItemField = profile.fields.neighborOutfitModels + 4;
    const rawTargetId = tables.uint(sourceRow, playerItemField);
    const target = context.main.get(rawTargetId);
    const value: ObservedItemOf<"neighborOutfit"> = {
      id: outfit.id,
      kind: "neighborOutfit",
      name: outfit.nameZh,
      description: outfit.descriptionZh,
      quality: qualities[0] ?? 0,
      image: use,
      tagIds: tags.value.tagIds,
      slotId: outfit.slotId,
      slotName: outfit.slotNameZh,
      neighborId: outfit.neighborId,
      playerItemId: targetId,
      bodyTypes: outfit.bodyTypes,
    };
    const sources = sourcesById.get(outfit.id) ?? [];
    for (const field of [
      "name",
      "description",
      "kind",
      "neighborId",
      "slotId",
      "slotName",
      "bodyTypes",
    ] as const)
      proofs.push({
        owner: "item",
        id: outfit.id,
        field,
        status: value[field] === null ? "absent" : "confirmed",
        sources,
        ruleId: "client.neighborOutfit.explicit_configuration",
        reasonCode: value[field] === null ? "not_configured" : null,
      });
    const relationSources: EvidenceSource[] = [uintSource(sourceRow, playerItemField, rawTargetId)];
    if (target) relationSources.push(fieldSource(target, [0]));
    else if (rawTargetId !== null)
      relationSources.push({
        kind: "tableScan",
        file: "prepared/ed.obb",
        table: profile.roots.items,
      });
    proofs.push({
      owner: "item",
      id: outfit.id,
      field: "playerItemId",
      status: targetId !== null ? "confirmed" : rawTargetId === null ? "absent" : "unresolved",
      sources: relationSources,
      ruleId: "client.neighborOutfit.explicit_configuration",
      reasonCode:
        targetId !== null
          ? null
          : rawTargetId === null
            ? "not_configured"
            : target
              ? "player_item_id_outside_matching_scope"
              : "player_item_id_unresolved",
    });
    proofs.push({
      owner: "item",
      id: outfit.id,
      field: "quality",
      status: "confirmed",
      sources: rows.length
        ? rows.flatMap((row) =>
            localizedSources(tables, row, [0, 15]).map(({ file, table, rowOffset, fields }) => ({
              kind: "table" as const,
              file,
              table,
              rowOffset,
              fields,
            })),
          )
        : sources,
      ruleId: "client.neighborOutfit.quality",
      reasonCode: null,
    });
    proofs.push(
      ...tags.proofs.map(({ fieldPath, ...proof }) => ({
        owner: "item" as const,
        id: outfit.id,
        field: fieldPath,
        ...proof,
      })),
    );
    return value;
  });
  return { items, proofs };
}
