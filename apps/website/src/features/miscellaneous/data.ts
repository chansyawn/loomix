import { loadPageView } from "@/features/resources/page-view";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import type { MiscellaneousItem } from "./model";

export type MiscellaneousData = MiscellaneousItem[];

export function projectMiscellaneous({ detailItems, base }: OmnidexIndexes) {
  return {
    items: detailItems.filter((item) => item.kind === "material").map(base),
    utilities: detailItems
      .filter((item) => item.kind === "utilityItem")
      .map((item): MiscellaneousItem => ({
        ...base(item),
        utilityType: item.giftBox ? "giftBox" : "other",
      })),
  };
}

export function loadMiscellaneous() {
  return loadPageView<ReturnType<typeof projectMiscellaneous>>("miscellaneous/index");
}
