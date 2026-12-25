import { z } from "zod";
import type { ContentContext } from "../../context.ts";
import { collectionSourceSchema, tableSource } from "../evidence.ts";
import { treeInvestigation } from "./tree-investigation.ts";
import { catalogSource, profile } from "../../../../../profile.ts";

export const detailInvestigationSchema = z.strictObject({
  source: z.strictObject({
    gameVersion: z.string(),
    dataRevision: z.number(),
    resourceRevision: z.number(),
  }),
  records: z.array(
    z.strictObject({
      id: z.number().int().positive(),
      field: z.string().min(1),
      status: z.literal("unconfirmed"),
      reason: z.string().min(1),
      candidates: z.json(),
      sources: collectionSourceSchema.array(),
    }),
  ),
});

export function detailInvestigation(context: ContentContext) {
  const { tables, scope } = context;
  const records: z.infer<typeof detailInvestigationSchema>["records"] = [];
  for (const [id, group] of scope.groups) {
    if (group === "creatures.item") {
      const scale = tables.byId(profile.roots.creatureScale).get(id);
      const ui = context.ui.get(id);
      const min = tables.uint(scale, 4);
      const max = tables.uint(scale, 5);
      const multiplier = tables.float(scale, 6);
      if (min === null || max === null || multiplier === null)
        records.push({
          id,
          field: "detail.creatureSize",
          status: "unconfirmed",
          reason: "creature_size_configuration_missing",
          candidates: {
            min,
            max,
            scale: tables.float(scale, 3),
            extraScale: tables.float(scale, 6),
          },
          sources: scale ? [tableSource(tables, scale, [0, 3, 4, 5, 6])] : [],
        });
      records.push({
        id,
        field: "detail.creatureGrades",
        status: "unconfirmed",
        reason: "per_star_size_score_and_sale_rules_not_confirmed",
        candidates: {
          displaySaleCandidate: tables.uint(ui, 14),
          gradeCandidate: tables.uint(ui, 12),
        },
        sources: ui ? [tableSource(tables, ui, [0, 12, 14])] : [],
      });
    }
    if (group === "plants.item") {
      const flowerRows = tables
        .rows(profile.roots.flowerStages)
        .filter((row) => [1, 2, 3].some((field) => tables.uint(row, field) === id));
      const flowerGroupRows = tables
        .rows(profile.roots.flowerGroups)
        .filter((row) => tables.vector(row, 2)?.includes(id) ?? false);
      records.push({
        id,
        field: "detail.hybridRecipes",
        status: "unconfirmed",
        reason: "client_flower_mappings_do_not_confirm_parent_to_offspring_recipe",
        candidates: {
          relationTable241: flowerRows.map((row) => ({
            id: tables.id(row),
            fields: [1, 2, 3].map((field) => tables.uint(row, field)),
          })),
          groupTable244: flowerGroupRows.map((row) => ({
            id: tables.id(row),
            group: tables.uint(row, 1),
            members: tables.vector(row, 2),
          })),
        },
        sources: [
          ...flowerRows.map((row) => tableSource(tables, row, [0, 1, 2, 3])),
          ...flowerGroupRows.map((row) => tableSource(tables, row, [0, 1, 2])),
        ],
      });
      const crop = context.vocabulary.cropsByProduct.get(id);
      if (crop)
        records.push({
          id,
          field: "detail.growth.maturityDays",
          status: "unconfirmed",
          reason: "cycle_and_stage_order_are_not_elapsed_day_confirmation",
          candidates: {
            cycleMode: tables.string(crop, 3),
            initialStages: tables.vector(crop, 4),
            regrowthStages: tables.vector(crop, 6),
          },
          sources: [tableSource(tables, crop, [0, 3, 4, 6, 10])],
        });
    }
  }
  records.push(...treeInvestigation(context));
  return detailInvestigationSchema.parse({ source: catalogSource, records });
}
