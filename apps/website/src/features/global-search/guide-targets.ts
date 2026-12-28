import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { gameGuidePages } from "@/features/handbook/introduction-pages";
import { duplicateTitleExcerpts, guideHeading } from "@/features/handbook/life-guide/page-text";
import { createNameMatcher } from "@/features/name-search/matcher";

export type GuidePageTarget = {
  kind: "guidePage";
  id: number;
  name: string;
  input: GuideInput;
  excerpt?: string;
};

export function guideTargets(
  guide: GuideView,
  input: GuideInput,
  keyword: string,
): GuidePageTarget[] {
  const matches = createNameMatcher(keyword);
  const alternate = input === "touch" ? "keyboard" : "touch";
  const titles = new Set<string>();
  const entries = [];
  for (const page of gameGuidePages(guide)) {
    // 同一篇的同名分页共用入口，篇内不同标题仍直达各自的分页。
    if (page.page === 1) titles.clear();
    const preferred = page[input] ?? page.keyboard;
    const other = page[alternate];
    const switchInput =
      other && other.title !== preferred.title && !matches(preferred.title) && matches(other.title);
    const content = switchInput ? other : preferred;
    if (titles.has(content.title)) continue;
    titles.add(content.title);
    entries.push({
      id: page.id,
      input: switchInput ? alternate : input,
      ...content,
      title: guideHeading(page.id, content.title),
    });
  }
  const excerpts = duplicateTitleExcerpts(entries);
  return entries.map(({ id, input, title }) => ({
    kind: "guidePage",
    id,
    name: title,
    input,
    excerpt: excerpts.get(id),
  }));
}
