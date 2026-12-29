import { oklabLightness } from "@/ui/lib/color";
import { groupForColors } from "./model";
import type { DyeFlower, DyeGroup, FlowerDyeing, MatchedFlower } from "./model";

export function candidateShades(group: DyeGroup) {
  return group.swatches
    .map((swatch) => ({ swatch, lightness: oklabLightness(swatch.color) }))
    .sort((left, right) => right.lightness - left.lightness)
    .map(({ swatch }) => swatch);
}

export interface FlowerDyeingResult {
  group: DyeGroup;
  single: boolean;
  partners: { tag: string; flowers: DyeFlower[] }[];
}

export function flowerDyeingResults(
  data: FlowerDyeing,
  flower: MatchedFlower,
): FlowerDyeingResult[] {
  const results = new Map<number, FlowerDyeingResult>();
  const single = groupForColors(data, flower.tag);
  if (single) results.set(single.id, { group: single, single: true, partners: [] });
  for (const tag of data.colors) {
    const group = groupForColors(data, flower.tag, tag);
    if (!group) continue;
    const flowers = data.flowersByColor.get(tag)!.filter((partner) => partner.id !== flower.id);
    if (!flowers.length) continue;
    const result = results.get(group.id) ?? { group, single: false, partners: [] };
    result.partners.push({ tag: data.colorLabels.get(tag)!, flowers });
    results.set(group.id, result);
  }
  return [...results.values()];
}

export function flowerDyeingUses(data: FlowerDyeing, itemId: number) {
  const flower = data.flowersById.get(itemId);
  if (!flower) return null;
  const results = flowerDyeingResults(data, flower);
  return results.length
    ? { tag: data.colorLabels.get(flower.tag)!, quantity: flower.quantity, results }
    : null;
}
