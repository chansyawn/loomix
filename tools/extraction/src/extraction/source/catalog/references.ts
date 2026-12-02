import type { ItemOf } from "@loomix/schema/catalog";
import type { ContentContext } from "./context.ts";
import type { SourceProof, WithImageUses } from "../../model.ts";
import { readItemDescription } from "./related-item-details.ts";
import { plainText } from "./model.ts";
import { localizedSources } from "./collection/evidence.ts";
import { profile } from "../../../profile.ts";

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
