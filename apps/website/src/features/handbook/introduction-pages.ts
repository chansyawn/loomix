import type { Introduction } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";

// 已有篇目接在最后一页后，其余主题以首节编号成篇。数组顺序即阅读顺序。
export const introductionTopics = [
  { categoryId: 6, dialogs: [1], after: 241 },
  { categoryId: 3, dialogs: [2] },
  { categoryId: 4, dialogs: [6, 4, 5], after: 275 },
  { categoryId: 3, dialogs: [12] },
  { categoryId: 5, dialogs: [18] },
  { categoryId: 3, dialogs: [31, 55] },
  { categoryId: 4, dialogs: [32], after: 351 },
  { categoryId: 7, dialogs: [42] },
  { categoryId: 7, dialogs: [41] },
];

type Position = Pick<GuideView["pages"][number], "categoryId" | "groupId" | "page" | "id">;

export function introductionPages(pages: Position[], introductions: Introduction[]) {
  const byId = new Map(introductions.map((entry) => [entry.id, entry]));
  const additions: GuideView["pages"] = [];
  for (const { categoryId, dialogs, after } of introductionTopics) {
    const parent = pages.find((page) => page.id === after && page.categoryId === categoryId);
    if (after && !parent) continue;
    const sections = dialogs.flatMap((id) => byId.get(id)?.sections ?? []);
    const groupId = parent?.groupId ?? sections[0]?.id;
    if (!groupId) continue;
    let page = parent?.page ?? 0;
    for (const { id, title, body, touch } of sections) {
      const keyboard = { title, body, image: null, video: null };
      additions.push({
        id,
        categoryId,
        groupId,
        page: ++page,
        keyboard,
        touch: touch && { ...keyboard, body: touch },
      });
    }
  }
  return additions;
}

export function gameGuidePages({ pages, introductions }: GuideView) {
  const groups = new Map<string, GuideView["pages"]>();
  for (const page of [...pages, ...introductionPages(pages, introductions)]) {
    const key = `${page.categoryId}/${page.groupId}`;
    const group = groups.get(key);
    if (group) group.push(page);
    else groups.set(key, [page]);
  }
  return Array.from(groups.values()).flat();
}
