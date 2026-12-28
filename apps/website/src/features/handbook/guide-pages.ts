import type { GuideView } from "@loomix/schema/website-resources";
import type { GuideInput } from "@loomix/schema/life-guide";

import { gameGuidePages } from "./introduction-pages.ts";

// 编号定位分页。分类、分组和篇内页码用于识别客户端更新导致的错连。
function guidePage(id: number, categoryId: number, groupId: number, page = 1) {
  return { id, categoryId, groupId, page };
}

export type GuideTarget = ReturnType<typeof guidePage> & { article?: boolean };

function guideArticle(id: number, category: number, group: number) {
  return { ...guidePage(id, category, group), article: true };
}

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
  fishing: guideArticle(35, 2, 1),
  catchingInsects: guidePage(39, 2, 2),
  beachcombing: guideArticle(41, 2, 3),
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
  cooking: guidePage(55, 3, 1),
  cookbook: guidePage(57, 3, 1, 2),
  freeCooking: guidePage(59, 3, 1, 3),
  dishQuality: guidePage(297, 3, 2),
  proficiency: guidePage(49, 3, 2, 2),
  dishEffects: guideArticle(20, 3, 6),
  creatingFurniture: guidePage(24, 3, 3),
  trackingMaterials: guidePage(23, 1, 8, 3),
  dyeingFurniture: guideArticle(317, 3, 34),
  furniturePlacement: guideArticle(67, 7, 1),
  lucaFruit: guidePage(47, 3, 9),
  planetBuilding: guidePage(90, 7, 11),
  roads: guideArticle(93, 7, 13),
  roller: guideArticle(116, 7, 15),
  capacity: guideArticle(122, 7, 16),
  selling: guidePage(33, 1, 13),
  market: guidePage(311, 3, 30),
  forecast: guidePage(313, 3, 31),
  comparing: guidePage(315, 3, 32),
  harvestPeriod: guidePage(28, 3, 33),
  bazaar: guidePage(221, 5, 6),
  magicWheel: guideArticle(247, 5, 10),
  wardrobe: guideArticle(348, 4, 20),
  neighborClothing: guidePage(349, 4, 20, 2),
  sizes: guidePage(351, 4, 20, 4),
  neighborProfile: guideArticle(127, 4, 1),
  bond: guidePage(137, 4, 2),
  gifts: guideArticle(139, 4, 3),
  preferences: guidePage(141, 4, 3, 2),
  levelUp: guidePage(145, 4, 4),
  movingIn: guideArticle(147, 4, 5),
  houseUpgrade: guidePage(167, 4, 8),
  friendshipFlower: guideArticle(146, 4, 18),
  invitation: guideArticle(191, 4, 14),
  wrapping: guideArticle(70, 4, 47),
  hats: guideArticle(901, 4, 901),
  wingChun: guideArticle(903, 4, 903),
  appraisal: guideArticle(907, 4, 907),
  trafficQuiz: guideArticle(911, 4, 911),
  beetleBattle: guideArticle(914, 4, 914),
  dollExchange: guideArticle(917, 4, 917),
  expedition: guideArticle(919, 4, 919),
  weeding: guideArticle(923, 4, 923),
  garden: guideArticle(275, 4, 16),
  fieldSign: guideArticle(241, 6, 7),
  season: guideArticle(1471373033, 3, 1471373033),
  vitality: guideArticle(419029708, 3, 419029708),
  shopping: guidePage(1311773843, 5, 1311773843),
  wishlist: guidePage(3012755044, 3, 3012755044),
  hairDye: guideArticle(1329233380, 3, 1329233380),
  vignette: guideArticle(443862490, 7, 443862490),
  decoration: guideArticle(4030056751, 7, 4030056751),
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
  return instructionTopics(targets, guide, input).map((topic) => topic.pages[0]!);
}

export function instructionTopics(
  targets: readonly GuideTarget[],
  guide: GuideView,
  input: GuideInput,
) {
  const pages = gameGuidePages(guide);
  const seen = new Set<number>();
  return targets.flatMap((target) => {
    const page = pages.find((part) => matchesGuidePage(target, part));
    if (!page || seen.has(page.id)) return [];
    const parts = target.article
      ? pages.filter((part) => part.categoryId === page.categoryId && part.groupId === page.groupId)
      : [page];
    const sections = parts
      .filter(({ id }) => !seen.has(id))
      .map((part) => {
        seen.add(part.id);
        return { id: part.id, ...(part[input] ?? part.keyboard) };
      });
    return [{ id: page.id, pages: sections, switchable: parts.some((part) => !!part.touch) }];
  });
}
