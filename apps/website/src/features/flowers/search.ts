import { z } from "zod";
import type { FlowerBreedingSeries } from "@/features/plants/model";

export const flowersSearchSchema = z.object({
  series: z.int().positive().optional().catch(undefined),
  target: z.int().positive().optional().catch(undefined),
});

export function flowerBreedingLocation(series: number, target?: number) {
  return { to: "/flowers", search: { series, target } } as const;
}

export function selectedFlowerSeries(series: FlowerBreedingSeries[], id?: number) {
  return series.find((group) => group.id === id) ?? series[0];
}
