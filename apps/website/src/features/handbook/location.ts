import { guidePages, type GuideTarget } from "./guide-pages.ts";
import type { GuideSearch } from "./life-guide/search";

export const activityIds = ["mining", "felling", "digging", "hangouts"] as const;
export type Activity = (typeof activityIds)[number];

// 同一篇里不同分页可能对应不同操作，链接定位到讲解该操作的分页。
export const activityGuidePages: Record<Activity, readonly GuideTarget[]> = {
  mining: [guidePages.mining, guidePages.stoneAppraisal],
  felling: [guidePages.felling],
  digging: [guidePages.lucaArbor],
  hangouts: [guidePages.encounters, guidePages.voyage],
};

export function activityLocation(
  activity: Activity,
  options: { source?: number; item?: number } = {},
) {
  return { to: "/handbook", search: { activity, ...options } } as const;
}

export function guideLocation(page: number) {
  return { to: "/handbook", search: { view: "guide", page } } as const;
}

export const treasureAnchor = "treasure";

export function relatedLocation(
  target: ReturnType<typeof activityLocation | typeof guideLocation>,
) {
  return {
    from: "/handbook",
    to: target.to,
    search: ({ q, input }: Pick<GuideSearch, "q" | "input">) => ({ ...target.search, q, input }),
  } as const;
}
