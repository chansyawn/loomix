import { guidePages, type GuideTarget } from "../handbook/guide-pages.ts";
import type { NeighborDetail } from "./view";

// 同一位友邻可能分多个等级解锁不同能力。分页与能力按客户端编号和对应的解锁等级一同复核。
export const personalGuides = new Map<number, { level: number; target: GuideTarget }>([
  [11, { level: 6, target: guidePages.wingChun }],
  [12, { level: 2, target: guidePages.dollExchange }],
  [1008, { level: 4, target: guidePages.appraisal }],
  [1009, { level: 8, target: guidePages.beetleBattle }],
  [1010, { level: 8, target: guidePages.garden }],
  [1011, { level: 2, target: guidePages.hats }],
  [1013, { level: 5, target: guidePages.expedition }],
  [1017, { level: 6, target: guidePages.trafficQuiz }],
  [1018, { level: 4, target: guidePages.weeding }],
]);

export function personalGuide({ id, bondLevels }: Pick<NeighborDetail, "id" | "bondLevels">) {
  const interaction = personalGuides.get(id);
  if (!interaction) return [];
  const level = bondLevels.find((row) => row.level === interaction.level);
  return level?.unlocks.some((unlock) => unlock.personal) ? [interaction.target] : [];
}

export function bondGuides(levels: NeighborDetail["bondLevels"]) {
  return [
    guidePages.bond,
    guidePages.gifts,
    guidePages.levelUp,
    ...(levels.some((row) => row.level === 7) ? [guidePages.invitation] : []),
    ...(levels.some((row) => row.level === 8) ? [guidePages.friendshipFlower] : []),
  ];
}
