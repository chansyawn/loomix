import { expect, test } from "vite-plus/test";
import { DATASET_FORMAT_VERSION } from "../common/identity.ts";
import { DatasetSchema } from "./index.ts";
import { datasetJsonSchema, datasetSections } from "./json-schema.ts";

test("公开结构描述下载文件中的全部资料领域和格式版本", () => {
  const schema = datasetJsonSchema();
  expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
  expect(schema.properties).toMatchObject({
    context: { properties: { formatVersion: { const: DATASET_FORMAT_VERSION } } },
    fertilizerBlend: { properties: { levels: { type: "array" } } },
  });
  for (const key of Object.keys(DatasetSchema.shape) as (keyof typeof datasetSections)[]) {
    expect(datasetSections[key], key).toMatch(/\S/);
    expect(schema.properties?.[key]).toMatchObject({ description: datasetSections[key] });
  }
});

test("商店报价的关联说明只作用于对应字段", () => {
  const catalog = datasetJsonSchema().properties?.catalog;
  expect(catalog).toMatchObject({
    properties: {
      purchaseOffers: {
        items: {
          properties: {
            shopId: { description: expect.stringContaining("catalog.shops[].id") },
            deliveredItemId: { description: expect.stringContaining("catalog.items[].id") },
            currencyItemId: { description: expect.stringContaining("catalog.items[].id") },
            sources: {
              description: expect.stringContaining("shop level"),
              items: {
                required: expect.arrayContaining(["kind", "shopLevel", "onDisplay", "tabIds"]),
              },
            },
          },
        },
      },
    },
  });
  expect(catalog).not.toHaveProperty("properties.shops.items.properties.id.description");
});
