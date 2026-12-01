import type { ItemOf } from "@loomix/schema/catalog";
import type { ContentContext } from "./context.ts";
import type { SourceProof, WithImageUses } from "../../model.ts";
import type { Row } from "../../types.ts";
import type { imageCollector } from "../images.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import type { NeighborImageSlot } from "../../neighbor-images/model.ts";
import { plainText } from "./model.ts";
import { localizedSources } from "./collection/evidence.ts";
import { profile } from "../../../profile.ts";

export function readReferences(
  context: Pick<ContentContext, "tables" | "main">,
  ids: readonly number[],
  {
    currencyIds,
    blueprintImages,
  }: {
    currencyIds: ReadonlySet<number>;
    blueprintImages: ReadonlyMap<number, NeighborImageSlot>;
  },
  images: Pick<ReturnType<typeof imageCollector>, "configured" | "need">,
) {
  const { tables, main } = context;
  const iconPaths = (row: Row) => [
    ...new Set(
      [4, 5].map((field) => tables.string(row, field)).filter((path): path is string => !!path),
    ),
  ];
  const currencyRows = tables.byId(profile.roots.ui, iconPaths, new Set(currencyIds));
  const proofs: SourceProof[] = [];
  const items = ids.map((id): WithImageUses<ItemOf<"reference">> => {
    const name = plainText(tables.text(main.get(id), 1));
    if (!name) throw new Error(`Unresolved referenced item ${id}`);
    const rows = tables.rows(profile.roots.ui).filter((row) => tables.id(row) === id);
    const details = rows.map((row) => {
      const key = tables.uint(row, 27);
      const entry = key ? tables.textmap[key] : undefined;
      const value = plainText(entry?.nameZh);
      const sources: EvidenceSource[] = [uintSource(row, 27, key)];
      if (entry) sources.push(fieldSource({ root: 1, rowOffset: entry.rowOffset }, [1]));
      else if (key) sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: 1 });
      return {
        value,
        status: value ? "confirmed" : key ? "unresolved" : "absent",
        sources,
      } as const;
    });
    const description = details[0]?.value ?? null;
    const status = details[0]?.status ?? "absent";
    if (details.some((detail) => detail.value !== description || detail.status !== status))
      throw new Error(`Conflicting referenced item details ${id}`);
    proofs.push({
      owner: "item",
      id,
      field: "description",
      status,
      sources: details.length
        ? details.flatMap((detail) => detail.sources)
        : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
      ruleId: "client.catalog.reference_details",
      reasonCode:
        status === "confirmed"
          ? null
          : status === "absent"
            ? "item_detail_not_configured"
            : "item_detail_text_unresolved",
    });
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
    let image = null;
    const blueprint = blueprintImages.get(id);
    if (blueprint) {
      const [config] = blueprint.configuration;
      if (!config) throw new Error(`Missing blueprint image configuration ${id}`);
      image = {
        use: images.need(
          { kind: "item", id, field: "image" },
          [{ object: blueprint.object, reference: config.reference }],
          "illustration",
          [
            {
              kind: "table",
              file: "prepared/ed.obb",
              table: config.table,
              rowOffset: config.rowOffset,
              fields: [0, config.field],
            },
          ],
          "configured_resource_missing",
          true,
        ),
      };
    } else if (currencyIds.has(id)) {
      const sources: EvidenceSource[] = rows.map((row) => ({
        kind: "table",
        file: "prepared/ed.obb",
        table: profile.roots.ui,
        rowOffset: row.rowOffset,
        fields: [0, 4, 5],
      }));
      if (!sources.length)
        sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui });
      image = {
        use: images.configured(
          { kind: "item", id, field: "image" },
          iconPaths(currencyRows.get(id)),
          "icon",
          sources,
          false,
          true,
        ),
      };
    } else {
      proofs.push({
        owner: "item",
        id,
        field: "image",
        status: "absent",
        sources: [],
        ruleId: "client.catalog.reference_details",
        reasonCode: "reference_icon_outside_scope",
      });
    }
    return { id, kind: "reference", name, description, image };
  });
  return { items, proofs };
}
