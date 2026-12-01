import assert from "node:assert/strict";
import { profile } from "../../../profile.ts";
import type { DyeingRegion } from "./inputs.ts";

const base = /^_TintColorHairBase(?:1|2|Shadow)$/;
const partial = /^_TintColorHairPartial(?:1|2|Shadow)$/;

export function materialProperties(region: DyeingRegion) {
  return [
    ...(region.colorMaterial?.matProperties ?? []).map(({ propertyName }, index) => ({
      propertyName,
      pointer: `/colorMaterial/matProperties/${index}/propertyName`,
    })),
    ...(region.colorMaterials ?? []).flatMap((material, materialIndex) =>
      (material.matProperties ?? []).map(({ propertyName }, index) => ({
        propertyName,
        pointer: `/colorMaterials/${materialIndex}/matProperties/${index}/propertyName`,
      })),
    ),
  ];
}

export function resolveDyeingRegion(
  itemId: number,
  regionId: number,
  properties: ReturnType<typeof materialProperties>,
) {
  const baseProperties = properties.filter(({ propertyName }) => base.test(propertyName));
  const partialProperties = properties.filter(({ propertyName }) => partial.test(propertyName));
  assert.ok(
    !baseProperties.length || !partialProperties.length,
    `Mixed dyeing material for ${itemId}:${regionId}`,
  );
  const text = profile.hairDyeing.regionText;
  assert.ok(
    baseProperties.length || partialProperties.length,
    `Unknown dyeing material for ${itemId}:${regionId}`,
  );
  return partialProperties.length
    ? { hash: text.partial, properties: partialProperties }
    : { hash: text.base, properties: baseProperties };
}
