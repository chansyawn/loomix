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
