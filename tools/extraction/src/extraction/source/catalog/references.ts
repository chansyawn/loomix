import { recipeSlotItemIds, type Gathering, type Item, type ItemOf } from "@loomix/schema/catalog";
import type { ContentContext } from "./context.ts";
import type { ObservedItem, SourceProof, WithImageUses } from "../../model.ts";
import { readItemDescription } from "./related-item-details.ts";
import { plainText } from "./model.ts";
import { localizedSources } from "./collection/evidence.ts";
import { profile } from "../../../profile.ts";

export function catalogItemReferences(
  items: readonly (ObservedItem | Item)[],
  gathering: readonly Gathering[],
) {
  const references = new Set<number>();
  for (const group of gathering) if (group.activity === "mining") references.add(group.itemId);
  for (const item of items) {
    if (item.kind === "utilityItem" && item.giftBox)
      for (const source of item.giftBox.sources)
        if ("itemId" in source) references.add(source.itemId);
    if (item.kind === "dish")
      for (const id of item.cookingRecipe?.slots.flatMap(recipeSlotItemIds) ?? [])
        references.add(id);
    if (item.kind === "inspoCard")
      for (const material of item.craftingRecipe.craftingMaterials ?? [])
        references.add(material.itemId);
    if (item.kind === "plant") for (const drop of item.drops ?? []) references.add(drop.itemId);
    if (item.kind === "neighborOutfit" && item.playerItemId !== null)
      references.add(item.playerItemId);
  }
  return references;
}

export function readReferences(
  context: Pick<ContentContext, "tables" | "main">,
  ids: readonly number[],
) {
  const { tables, main } = context;
  const proofs: SourceProof[] = [];
  const items = ids.map((id): WithImageUses<ItemOf<"reference">> => {
    const name = plainText(tables.text(main.get(id), 1));
    if (!name) throw new Error(`Unresolved referenced item ${id}`);
    const rows = tables.rows(profile.roots.ui).filter((row) => tables.id(row) === id);
    const { description, proof } = readItemDescription(
      tables,
      id,
      rows,
      "client.catalog.reference_details",
    );
    proofs.push(proof);
    for (const [field, sources] of [
      ["kind", localizedSources(tables, main.get(id), [0])],
      ["name", localizedSources(tables, main.get(id), [0, 1])],
    ] as const)
      proofs.push({
        owner: "item",
        id,
        field,
        status: "confirmed",
        sources: sources.map(({ file, table, rowOffset, fields }) => ({
          kind: "table",
          file,
          table,
          rowOffset,
          fields,
        })),
        ruleId: "client.catalog.reference_details",
        reasonCode: null,
      });
    proofs.push({
      owner: "item",
      id,
      field: "image",
      status: "absent",
      sources: [],
      ruleId: "client.catalog.reference_details",
      reasonCode: "reference_icon_outside_scope",
    });
    return { id, kind: "reference", name, description, image: null };
  });
  return { items, proofs };
}
