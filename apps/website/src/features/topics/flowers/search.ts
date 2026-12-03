import { z } from "zod";
import type { FlowerHybridizationSeries } from "@/features/omnidex/plants/model";

export const flowersSearchSchema = z.object({
  series: z.int().positive().optional().catch(undefined),
});

export function selectedFlowerSeries(series: FlowerHybridizationSeries[], id?: number) {
  return series.find((group) => group.id === id) ?? series[0];
}
