import { expect, test } from "vite-plus/test";
import { collection, datasetFixture, plant } from "../../../../packages/schema/tests/fixture.ts";
import { parseFlowerBreeding } from "../extraction/external/flower-breeding.ts";
import { flowerBreedingFile } from "../extraction/external/flower-breeding.ts";
import { flowerInputFixture } from "../extraction/fixtures/flower-breeding.ts";
import type { FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import { verifyFlowerBreeding } from "./flower-breeding.ts";

test("独立验收直接核对封存关系和字段位置", () => {
  const { source, catalog } = datasetFixture();
  catalog.items = [1, 2, 3, 4].map((id) => ({ ...plant(id), plantType: "flower" as const }));
  const recipe = { parentItemIds: [1, 2] as [number, number], productItemId: 3 };
  const series = { ...collection(10, "plant", [1, 2, 3, 4]), flowerBreeding: [recipe] };
  catalog.collections = [series];
  const input = parseFlowerBreeding(
    Buffer.from(JSON.stringify(flowerInputFixture(source, [{ ...recipe, seriesId: 10 }]))),
    source,
  );
  const fields: FieldEvidence[] = ["flowerBreeding", "flowerBreeding.0"].map((fieldPath) => ({
    entity: { collection: "catalog.collections", id: 10 },
    fieldPath,
    status: "confirmed",
    sources: [
      {
        kind: "manual",
        file: `source/${flowerBreedingFile}`,
        sha256: input.sha256,
        pointer: "/recipes/0",
      },
    ],
    ruleId: "external.flower_breeding",
    reasonCode: null,
  }));
  expect(() => verifyFlowerBreeding(catalog, fields, input)).not.toThrow();
  const incorrectFields = fields.map((proof) => ({
    ...proof,
    sources: proof.sources.map((entry) => ({ ...entry, pointer: "/recipes/1" })),
  }));
  expect(() => verifyFlowerBreeding(catalog, incorrectFields, input)).toThrow("Incorrect evidence");
  series.flowerBreeding = [{ ...recipe, productItemId: 4 }];
  expect(() => verifyFlowerBreeding(catalog, incorrectFields, input)).toThrow(
    "Unexpected published",
  );
});
