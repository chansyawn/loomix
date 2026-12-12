import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import type { MiscellaneousItem } from "./model";

export type MiscellaneousData = MiscellaneousItem[];

export function projectMiscellaneous({ listed, base }: OmnidexIndexes) {
  return {
    items: listed.filter((item) => item.kind === "material").map(base),
    utilities: listed.filter((item) => item.kind === "utilityItem").map(base),
  };
}

export async function loadMiscellaneous() {
  return readWebsiteView<ReturnType<typeof projectMiscellaneous>>("miscellaneous/index");
}
