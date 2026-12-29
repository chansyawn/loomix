import { z } from "zod";
import { ContextSchema, HashSchema, IdSchema } from "@loomix/schema/common";

export const EntityRefSchema = z.strictObject({
  collection: z.string().min(1),
  id: z.union([IdSchema, z.string().min(1)]),
});
export const TableFieldSourceSchema = z
  .strictObject({
    kind: z.literal("table"),
    file: z.string().min(1),
    table: z.number().int().nonnegative(),
    rowOffset: z.number().int().nonnegative(),
    fields: z.number().int().nonnegative().array().min(1),
    rawUint: z.uint32().optional(),
  })
  .refine((source) => source.rawUint === undefined || source.fields.length === 1, {
    message: "A raw unsigned value must identify exactly one field",
  });
export type TableFieldSource = z.infer<typeof TableFieldSourceSchema>;
export const AssetJsonSourceSchema = z.strictObject({
  kind: z.literal("assetJson"),
  file: z.string().min(1),
  source: z.string().min(1),
  pathId: z.string().min(1),
  pointer: z.string().refine((value) => value === "" || value.startsWith("/")),
  sha256: HashSchema,
});
export const EvidenceSourceSchema = z.discriminatedUnion("kind", [
  TableFieldSourceSchema,
  z.strictObject({ kind: z.literal("asset"), file: z.string().min(1), pathId: z.string().min(1) }),
  AssetJsonSourceSchema,
  AssetJsonSourceSchema.omit({ pathId: true }).extend({
    kind: z.literal("prefabJson"),
    container: z.string().min(1),
    component: z.string().min(1),
  }),
  z.strictObject({
    kind: z.literal("tableScan"),
    file: z.string().min(1),
    table: z.number().int().nonnegative(),
  }),
  z.strictObject({
    kind: z.literal("manual"),
    file: z.string().min(1),
    pointer: z.string().startsWith("/"),
    sha256: HashSchema,
  }),
]);
export const FieldProvenanceSchema = z
  .strictObject({
    entity: EntityRefSchema,
    fieldPath: z.string().min(1),
    status: z.enum(["confirmed", "absent", "unresolved"]),
    sources: EvidenceSourceSchema.array(),
    ruleId: z.string().min(1),
    reasonCode: z.string().min(1).nullable(),
  })
  .superRefine((proof, ctx) => {
    if (proof.status !== "confirmed" && proof.reasonCode === null)
      ctx.addIssue({
        code: "custom",
        path: ["reasonCode"],
        message: "Unresolved or absent fields require a reason",
      });
    if (proof.status === "confirmed" && proof.sources.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["sources"],
        message: "Confirmed fields require concrete provenance",
      });
  });
export const FieldProvenanceReportSchema = ContextSchema.extend({
  kind: z.literal("field-provenance"),
  fields: FieldProvenanceSchema.array(),
});
export type FieldProvenance = z.infer<typeof FieldProvenanceSchema>;
export type EvidenceSource = z.infer<typeof EvidenceSourceSchema>;
export type FieldProvenanceReport = z.infer<typeof FieldProvenanceReportSchema>;
