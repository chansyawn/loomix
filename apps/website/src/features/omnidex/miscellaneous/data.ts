import { readWebsiteView, websiteViews } from "@/features/resources/views";
import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import type { MiscellaneousItem } from "./model";

export type MiscellaneousData = MiscellaneousItem[];

export function projectMiscellaneous({ listed, base }: OmnidexIndexes) {
  return {
    items: listed.filter((item) => item.kind === "material").map(base),
    utilities: listed.filter((item) => item.kind === "utilityItem").map(base),
  };
}

export async function loadMiscellaneous() {
  if (websiteViews)
    return readWebsiteView<ReturnType<typeof projectMiscellaneous>>("lists/miscellaneous");
  return projectMiscellaneous(await loadOmnidexIndexes());
}
