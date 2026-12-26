import type { GuideView } from "@loomix/schema/website-resources";
import type { GuideInput } from "@loomix/schema/life-guide";

// 编号定位分页。分类、分组和篇内页码用于识别客户端更新导致的错连。
function guidePage(id: number, categoryId: number, groupId: number, page = 1) {
  return { id, categoryId, groupId, page };
}

export type GuideTarget = ReturnType<typeof guidePage>;

export const guidePages = {
  felling: guidePage(13, 1, 6),
  mining: guidePage(15, 1, 6, 2),
  stoneAppraisal: guidePage(908, 4, 907, 2),
  lucaArbor: guidePage(79, 3, 8),
  encounters: guidePage(18, 4, 19),
  voyage: guidePage(105, 3, 22),
  anchor: guidePage(107, 3, 23),
  companions: guidePage(341, 4, 17),
  abilities: guidePage(343, 4, 17, 2),
  tracking: guidePage(25, 1, 8, 4),
  fishing: guidePage(35, 2, 1),
  catchingInsects: guidePage(39, 2, 2),
  beachcombing: guidePage(41, 2, 3),
  seasonAndWeather: guidePage(62, 2, 11),
  shakingTrees: guidePage(5, 1, 3),
  treeSpacing: guidePage(75, 2, 13),
  sowing: guidePage(229, 6, 1),
  watering: guidePage(231, 6, 2),
  transplanting: guidePage(45, 6, 18),
  largeCrops: guidePage(233, 6, 3),
  unusualCrops: guidePage(235, 6, 4),
  kingCrops: guidePage(237, 6, 5),
  colorfulKingCrops: guidePage(6004, 6, 16),
  flowerBreeding: guidePage(6002, 6, 14),
  flowerRegression: guidePage(6003, 6, 15),
  fertilizer: guidePage(299, 6, 10),
  fertilizerEffects: guidePage(113, 6, 10, 2),
  applyingFertilizer: guidePage(301, 6, 11),
  mixingFertilizer: guidePage(303, 6, 12),
  fertilizerIngredients: guidePage(305, 6, 13),
  site: guidePage(96, 7, 101),
  waterside: guidePage(98, 7, 101, 2),
  beach: guidePage(102, 7, 101, 3),
  placingItems: guidePage(103, 7, 102),
  area: guidePage(104, 7, 103),
  adjacency: guidePage(106, 7, 104),
};

export function matchesGuidePage(target: GuideTarget, candidate: GuideTarget) {
  return (
    target.id === candidate.id &&
    target.categoryId === candidate.categoryId &&
    target.groupId === candidate.groupId &&
    target.page === candidate.page
  );
}

export function resolveGuideLinks(
  targets: readonly GuideTarget[],
  guide: GuideView,
  input: GuideInput,
) {
  const links = [];
  const seen = new Set<number>();
  for (const target of targets) {
    if (seen.has(target.id)) continue;
    const page = guide.pages.find((page) => matchesGuidePage(target, page));
    if (!page) continue;
    seen.add(target.id);
    const { title, video } = page[input] ?? page.keyboard;
    links.push({ id: target.id, title, video });
  }
  return links;
}
