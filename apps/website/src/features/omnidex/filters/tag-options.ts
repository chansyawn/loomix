import { m } from "@/paraglide/messages.js";
import { facetOptions, type TagOption } from "../data/tag-facets";
import { flattenFilterOptions, type FilterOption } from "./filter-types";
import { tagFilterOptions } from "./tag-labels";

type Member = { name: string; typeName?: string };

// 只修饰新建的筛选选项，物品本身的分类名不变。用未筛选全集，避免勾选条件后选项改名。
export function distinguishTagOptions(
  options: FilterOption[],
  membersFor: (value: string) => readonly Member[],
) {
  const paths = new Map<string, FilterOption[]>();
  for (const option of flattenFilterOptions(options)) {
    const path = option.chipLabel ?? option.label;
    const peers = paths.get(path) ?? [];
    peers.push(option);
    paths.set(path, peers);
  }
  for (const peers of paths.values()) {
    if (peers.length < 2) continue;
    const members = peers.map(({ value }) => membersFor(value));
    const types = members.map((items) => {
      const type = items[0]?.typeName;
      return type && items.every((item) => item.typeName === type) ? type : null;
    });
    const byType = !types.includes(null) && new Set(types).size === peers.length;
    const examples = byType ? [] : distinctExamples(members);
    for (const [i, option] of peers.entries()) {
      const type = byType && types[i];
      const item = examples[i];
      const describe = (name: string) =>
        type ? `${name} · ${type}` : item ? m.tag_example({ name, item }) : name;
      option.label = describe(option.label);
      if (option.chipLabel) option.chipLabel = describe(option.chipLabel);
    }
  }
  return options;
}

function distinctExamples(groups: readonly (readonly Member[])[]) {
  // 同名物品即使 ID 不同，也不能拿来说明两个分支的区别。
  const names = groups.map((items) => new Set(items.map(({ name }) => name)));
  return names.map((group, i) => {
    let shortest: string | undefined;
    for (const name of group) {
      if (shortest && name.length >= shortest.length) continue;
      if (names.some((others, j) => i !== j && others.has(name))) continue;
      shortest = name;
    }
    return shortest;
  });
}

function categoryTree(tags: readonly TagOption[]) {
  const nodes = new Map<string, FilterOption>();
  const roots: FilterOption[] = [];
  for (const { value, label, parentValue } of tags) {
    if (nodes.has(value)) continue;
    const node = { value, label };
    nodes.set(value, node);
    // 投影按深度排序，父级始终先于子级。翻译后的路径不能用于识别父级。
    if (!parentValue) roots.push(node);
    else {
      const parent = nodes.get(parentValue);
      if (!parent) throw new Error(`分类 ${value} 缺少上级 ${parentValue}`);
      (parent.children ??= []).push(node);
    }
  }
  return tagFilterOptions(roots);
}

export function classificationOptions(
  rows: readonly { name: string; classificationTags: readonly TagOption[] }[],
  layout: "tree" | "flat" = "flat",
) {
  const tags = rows.flatMap((row) => row.classificationTags);
  const options = layout === "tree" ? categoryTree(tags) : facetOptions(tags);
  return distinguishTagOptions(options, (value) =>
    rows.filter((row) => row.classificationTags.some((tag) => tag.value === value)),
  );
}
