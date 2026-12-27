import { guidePages, type GuideTarget } from "./guide-pages.ts";
import type { guideLocation } from "./life-guide/location";

export const activityIds = ["mining", "felling", "digging", "hangouts"] as const;
export type Activity = (typeof activityIds)[number];

// 同一篇里不同分页可能对应不同操作，链接定位到讲解该操作的分页。
export const activityGuidePages: Record<Activity, readonly GuideTarget[]> = {
  mining: [guidePages.mining, guidePages.stoneAppraisal],
  felling: [guidePages.felling],
  digging: [guidePages.lucaArbor],
  hangouts: [guidePages.encounters, guidePages.voyage],
};

export function activityLocation(activity: Activity) {
  return { to: "/handbook", search: { activity } } as const;
}

export function relatedLocation(
  target: ReturnType<typeof activityLocation | typeof guideLocation> & { hash?: string },
) {
  return {
    ...target,
    from: "/handbook",
    search: ({ q }: { q?: string }) => ({ ...target.search, q }),
  } as const;
}
