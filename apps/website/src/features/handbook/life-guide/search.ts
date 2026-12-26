import { z } from "zod";
import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { prepareNameQuery } from "@/features/name-search/matcher";
import { filterId, searchTerm } from "@/features/wiki-pages/list-page/search";
import { keyLabel } from "./keys";

export const guideSearchSchema = z.object({
  q: searchTerm,
  category: filterId,
  page: filterId,
  input: z.enum(["keyboard", "touch"]).nullable().catch(null).default(null),
});
export type GuideSearch = z.output<typeof guideSearchSchema>;

type Page = GuideView["pages"][number];
export type GuideSection = Page["keyboard"] & { id: number };
export type Article = {
  category: GuideView["categories"][number];
  pages: GuideSection[];
  switchable: boolean;
};

export type GuideResult = {
  article: Article;
  target: GuideSection;
  excerpt?: string;
  input?: GuideInput;
};

function articlesFor(data: GuideView, input: GuideInput): Article[] {
  const categories = new Map(data.categories.map((category) => [category.id, category]));
  const articles: Article[] = [];
  for (const page of data.pages) {
    if (page.page === 1)
      articles.push({ category: categories.get(page.categoryId)!, pages: [], switchable: false });
    const article = articles.at(-1)!;
    const content = page[input] ?? page.keyboard;
    article.pages.push({ ...content, id: page.id });
    if (page.touch) article.switchable = true;
  }
  return articles;
}

function findArticles(articles: Article[], keyword: string) {
  const { normalize, term, matches } = prepareNameQuery(keyword);
  const titles: GuideResult[] = [];
  const bodies: GuideResult[] = [];
  for (const article of articles) {
    const title = article.pages.find((page) => matches(normalize(page.title)));
    if (title) {
      titles.push({ article, target: title });
      continue;
    }
    for (const page of article.pages) {
      const text = page.body.map((part) => (part.key ? keyLabel(part.text) : part.text)).join("");
      const line = text.split("\n").find((line) => normalize(line).includes(term));
      if (!line) continue;
      const start = Math.max(0, normalize(line).indexOf(term) - 14);
      const excerpt = (start ? "…" : "") + line.slice(start);
      bodies.push({ article, target: page, excerpt });
      break;
    }
  }
  return [...titles, ...bodies];
}

export function resolveGuide(
  data: GuideView,
  search: GuideSearch,
  input: GuideInput,
  { compact = false, bookmark }: { compact?: boolean; bookmark?: number | null } = {},
) {
  const articles = articlesFor(data, input);
  // 窄屏返回目录时定位上次点选的篇目，只有链接中的分页会打开阅读页。
  const targetPage = search.page ?? (compact ? bookmark : null);
  const current = articles.find((article) => article.pages.some(({ id }) => id === targetPage));
  const selected = search.page ? current : undefined;
  const category =
    current?.category ??
    data.categories.find(({ id }) => id === search.category) ??
    (compact ? undefined : data.categories[0]);
  const groups = data.categories.map((entry) => ({
    category: entry,
    results: articles
      .filter((article) => article.category.id === entry.id)
      .map((article) => ({ article, target: article.pages[0]! })),
  }));
  const results = search.q.trim() ? findArticles(articles, search.q) : null;
  if (results) {
    // 优先保留当前操作方式的命中。另一套文案独有的结果需要切到能看到原文的操作方式。
    const seen = new Set(results.map(({ article }) => article.pages[0]!.id));
    const alternate = input === "touch" ? "keyboard" : "touch";
    for (const result of findArticles(articlesFor(data, alternate), search.q))
      if (!seen.has(result.article.pages[0]!.id)) results.push({ ...result, input: alternate });
  }
  const visible: GuideResult[] =
    results ?? groups.find((group) => group.category === category)?.results ?? [];
  const preview =
    visible.find(({ target }) => target.id === bookmark) ?? (compact ? undefined : visible[0]);
  return {
    groups,
    category,
    results,
    article: selected ?? preview?.article,
    input: selected ? input : (preview?.input ?? input),
    page: selected ? search.page : preview?.target.id,
    reading: !!selected,
  };
}
