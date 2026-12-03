import type { OmnidexIndexes } from "../data/indexes.ts";
import type { MiscellaneousItem } from "./model.ts";

export type MiscellaneousData = MiscellaneousItem[];

export function projectMiscellaneous({ listed, base }: OmnidexIndexes) {
  return {
    items: listed.filter((item) => item.kind === "material").map(base),
    utilities: listed.filter((item) => item.kind === "utilityItem").map(base),
  };
}
