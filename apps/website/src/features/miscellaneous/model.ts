import type { OmnidexEntrySummary } from "@/features/omnidex/data/entry";

export type MiscellaneousItem = OmnidexEntrySummary & {
  utilityType?: "giftBox" | "other";
};
