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
  for (const key of Object.keys(DatasetSchema.shape)) {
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

test("领域声明的说明随公开结构导出，奖励引用按实际目标区分", () => {
  const { properties } = datasetJsonSchema();
  const season = properties?.themeSeasons;
  expect(season).toHaveProperty(
    "items.properties.calendar.anyOf.0.properties.periods.description",
    expect.stringContaining("UTC offset"),
  );
  expect(season).toHaveProperty(
    "items.properties.neighborIds.description",
    expect.stringContaining("neighbors.neighbors[].id"),
  );
  expect(properties?.catalog).toHaveProperty(
    "properties.categoryRewards.items.properties.rewards.items.properties.itemId.description",
    expect.stringContaining("catalog.rewardDisplays[].id"),
  );
  expect(properties?.catalog).toHaveProperty(
    "properties.gathering.items.oneOf.0.properties.rewards.items.properties.itemId.description",
    expect.stringContaining("Different quantities"),
  );
  const gathering = "properties.gathering.items.oneOf";
  expect(properties?.catalog).toHaveProperty(
    `${gathering}.1.properties.rewards.items.properties.dailyDropLimit.description`,
    expect.stringMatching(/inferred.*unconfirmed/i),
  );
  expect(properties?.catalog).toHaveProperty(
    `${gathering}.0.properties.rewards.items.properties.specialDrop.description`,
    expect.stringContaining("effect on the draw is unknown"),
  );
  expect(properties?.catalog).not.toHaveProperty(
    `${gathering}.0.properties.rewards.items.properties.dailyDropLimit`,
  );
  expect(properties?.catalog).not.toHaveProperty(
    `${gathering}.1.properties.rewards.items.properties.specialDrop`,
  );
  for (const field of ["specialDrop", "dailyDropLimit"])
    expect(properties?.catalog).not.toHaveProperty(
      `${gathering}.2.properties.rewards.items.properties.${field}`,
    );
  expect(season).toHaveProperty(
    "items.properties.milestones.items.properties.rewards.items.properties.itemId.description",
    expect.stringContaining("catalog.rewardDisplays[].id"),
  );
  expect(season).not.toHaveProperty("items.properties.id.description");
});

test("公开资料说明区分玩家记录、位置估计和客户端配置", () => {
  const { properties } = datasetJsonSchema();
  expect(properties?.catalog).toHaveProperty(
    "properties.collections.items.properties.flowerBreeding.description",
    expect.stringMatching(/player.*success rate/i),
  );
  expect(properties?.catalog).toHaveProperty(
    "properties.purchaseOffers.items.properties.currencyFromText.description",
    expect.stringContaining("in-game instructions"),
  );
  const construction = properties?.construction;
  expect(construction).toHaveProperty(
    "properties.roads.description",
    expect.stringContaining("provisionally"),
  );
  expect(construction).toHaveProperty(
    "properties.decalGroups.description",
    expect.stringContaining("by its name"),
  );
  for (const key of ["roads", "decalGroups"])
    expect(construction).toHaveProperty(
      `properties.${key}.items.properties.unlockItemId.description`,
      expect.stringContaining("Default availability is unknown"),
    );
  expect(properties?.starsea).toHaveProperty(
    "properties.regions.items.properties.map.anyOf.0.properties.gates.description",
    expect.stringMatching(/estimat/i),
  );
  expect(properties?.gameplayTags).toHaveProperty(
    "properties.tags.items.properties.displayName.description",
    expect.stringContaining("Loomix"),
  );
  expect(properties?.gameplayTags).toHaveProperty(
    "properties.tags.items.properties.displayNameSupplemented.description",
    expect.stringContaining("client"),
  );
});
