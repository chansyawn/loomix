import type { Dataset } from "@loomix/schema/dataset";
import type { FieldProvenance } from "../evidence/domain-schema.ts";
import type { CollectionEvidence } from "../source/catalog/collection/evidence.ts";
import { evidenceField } from "./validate-evidence.ts";

export function plantingDomainEvidence(
  proofs: CollectionEvidence[],
  dataset: Dataset,
): FieldProvenance[] {
  const items = new Map(dataset.catalog.items.map((item) => [item.id, item]));
  return proofs.flatMap((proof): FieldProvenance[] => {
    // 生长配置已内嵌到同 ID 的种子，配置字段映射到 growth 下。
    if (proof.field === "image" || proof.field.endsWith(".image")) return [];
    let fieldPath = proof.owner === "seed" ? proof.field : `growth.${proof.field}`;
    const seed = items.get(proof.id);
    if (seed?.kind !== "seed") throw new Error(`Missing growth owner ${proof.id}`);
    const sources: FieldProvenance["sources"] = proof.sources.map(
      ({ file, table, rowOffset, fields }) => ({
        kind: "table",
        file,
        table,
        rowOffset,
        fields,
      }),
    );
    const admissions: FieldProvenance[] = [];
    if (proof.owner === "growth" && proof.field.startsWith("stages.")) {
      const [, stageId, field] = proof.field.split(".");
      const index = seed.growth.stages.findIndex((stage) => stage.stageItemId === Number(stageId));
      if (index < 0) throw new Error(`Missing growth stage ${stageId}`);
      fieldPath = `growth.stages.${index}.${field}`;
      if (field === "stageItemId" && items.get(Number(stageId))?.kind === "growthStage")
        admissions.push({
          entity: { collection: "catalog.items", id: Number(stageId) },
          fieldPath: "kind",
          status: "confirmed",
          sources,
          ruleId: "client.plants.admitted_seed_stage",
          reasonCode: null,
        });
    }
    if (!evidenceField(seed, fieldPath).found) return [];
    return [
      ...admissions,
      {
        entity: { collection: "catalog.items", id: proof.id },
        fieldPath,
        status: proof.status === "unconfirmed" ? "unresolved" : proof.status,
        sources,
        ruleId: "client.planting.explicit_configuration",
        reasonCode: proof.reason ?? null,
      },
    ];
  });
}
