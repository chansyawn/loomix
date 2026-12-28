import type { Introduction } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";

type IntroductionTopic = {
  categoryId: number;
  dialogs: number[];
  after?: number;
  sectionIds?: number[];
};

// 同一玩法接在原篇末页后，其余以首节编号成篇。跨玩法的弹窗按正文编号拆分。
export const introductionTopics: IntroductionTopic[] = [
  { categoryId: 1, dialogs: [51] },
  { categoryId: 6, dialogs: [1], after: 241 },
  { categoryId: 3, dialogs: [2, 36] },
  { categoryId: 5, dialogs: [3], after: 1110 },
  { categoryId: 4, dialogs: [6, 4, 5], after: 275 },
  { categoryId: 5, dialogs: [7], after: 281 },
  { categoryId: 5, dialogs: [8], after: 257 },
  { categoryId: 4, dialogs: [9], after: 922 },
  { categoryId: 5, dialogs: [10], after: 279 },
  { categoryId: 3, dialogs: [12] },
  { categoryId: 3, dialogs: [14], after: 101 },
  { categoryId: 5, dialogs: [15], after: 289 },
  { categoryId: 5, dialogs: [16] },
  { categoryId: 5, dialogs: [18] },
  { categoryId: 3, dialogs: [19] },
  { categoryId: 4, dialogs: [25, 32], after: 351 },
  { categoryId: 3, dialogs: [31, 55] },
  { categoryId: 5, dialogs: [35], after: 1111 },
  { categoryId: 3, dialogs: [37] },
  { categoryId: 7, dialogs: [42], sectionIds: [443862490, 443862491] },
  { categoryId: 7, dialogs: [42], sectionIds: [443862498], after: 97 },
  { categoryId: 7, dialogs: [41] },
];

// 单节标题过于笼统或与原篇同名时，用客户端提供的功能名。
const useDialogTitle = new Set([19, 35, 36]);

type Position = Pick<GuideView["pages"][number], "categoryId" | "groupId" | "page" | "id">;

export function introductionPages(pages: Position[], introductions: Introduction[]) {
  const byId = new Map(introductions.map((entry) => [entry.id, entry]));
  const additions: GuideView["pages"] = [];
  for (const { categoryId, dialogs, after, sectionIds } of introductionTopics) {
    const parent = pages.find((page) => page.id === after && page.categoryId === categoryId);
    if (after && !parent) continue;
    const sections = dialogs.flatMap((id) => {
      const dialog = byId.get(id);
      if (!dialog) return [];
      return dialog.sections
        .filter((section) => !sectionIds || sectionIds.includes(section.id))
        .map((section) => (useDialogTitle.has(id) ? { ...section, title: dialog.title } : section));
    });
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
