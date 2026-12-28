import { guidePages, type GuideTarget } from "./guide-pages.ts";

export const activityIds = ["mining", "felling", "digging", "hangouts", "abilities"] as const;
export type Activity = (typeof activityIds)[number];

// 同一篇里不同分页可能对应不同操作，链接定位到讲解该操作的分页。
export const activityGuidePages: Record<Activity, readonly GuideTarget[]> = {
  mining: [guidePages.mining, guidePages.stoneAppraisal],
  felling: [guidePages.felling],
  digging: [guidePages.lucaArbor],
  hangouts: [guidePages.encounters, guidePages.voyage],
  abilities: [guidePages.bond, guidePages.levelUp],
};

export function activityLocation(activity: Activity) {
  return { to: "/handbook", search: { activity } } as const;
}
