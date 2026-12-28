import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { guidePages } from "../guide-pages";

export function keyLabel(key: string) {
  switch (key) {
    case "LeftMouse":
      return m.life_guide_left_click();
    case "RightMouse":
      return m.life_guide_right_click();
    case "Leave":
      return m.life_guide_leave();
    case "LeftShift":
      return m.life_guide_left_shift();
    case "Escape":
      return "Esc";
    default:
      return key;
  }
}

type GuideContent = GuideView["pages"][number]["keyboard"];

// 奇季说明的第一节只写了纪念礼兑换，目录和搜索还需包含所属玩法。
export function guideHeading(id: number, title: string) {
  return id === guidePages.season.id ? `${m.nav_seasons()} · ${title}` : title;
}

export function guideText({ body }: GuideContent) {
  return body.map((part) => (part.key ? keyLabel(part.text) : part.text)).join("");
}

// 不同篇目或分页可能译成相同的标题。只在同一份目录发生重名时提供对应操作方式的正文首行。
export function duplicateTitleExcerpts(pages: readonly (GuideContent & { id: number })[]) {
  const counts = new Map<string, number>();
  for (const { title } of pages) counts.set(title, (counts.get(title) ?? 0) + 1);
  const excerpts = new Map<number, string>();
  for (const page of pages) {
    if (counts.get(page.title)! > 1)
      excerpts.set(page.id, guideText(page).trim().split("\n", 1)[0]!);
  }
  return excerpts;
}
