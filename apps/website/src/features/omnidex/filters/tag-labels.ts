import { m } from "@/paraglide/messages.js";
import type { WebsiteTagIndex } from "../data/website-tags";
import type { FilterOption } from "./filter-types";

function scopeName(name: string, parent: string | undefined, children: readonly string[]) {
  if (parent === name) return m.tag_subcategory({ name });
  if (children.includes(name)) return m.tag_parent_category({ name });
  return name;
}

// 树中可同时看到父子选项，摘要只保留一次原名和当前选中的范围。
export function tagFilterOptions(
  options: readonly FilterOption[],
  path: readonly string[] = [],
): FilterOption[] {
  return options.map((option) => {
    const { label: name, children = [] } = option;
    const parent = path.at(-1);
    const prefix = parent === name ? path.slice(0, -1) : path;
    const label = scopeName(
      name,
      parent,
      children.map((child) => child.label),
    );
    return {
      ...option,
      label,
      chipLabel: [...prefix, label].join(" / "),
      children: tagFilterOptions(children, [...prefix, name]),
    };
  });
}

// 详情只在最终可见的同组入口中消歧，保留语言切换后仍可筛选的上级名称。
export function detailTagLabels<T extends { id: number; name: string }>(
  tags: readonly T[],
  index: WebsiteTagIndex,
): T[] {
  const names = new Map<string, T[]>();
  for (const tag of tags) {
    const group = names.get(tag.name) ?? [];
    group.push(tag);
    names.set(tag.name, group);
  }
  const labels = new Map<number, string>();
  for (const [name, group] of names) {
    if (group.length < 2) continue;
    const paths = group.map((tag) => index.ancestors(tag.id).slice(1).filter(index.isFilterable));
    for (const [position, tag] of group.entries()) {
      const ancestors = paths[position]!;
      const parent = group.find((other) => other.id === ancestors[0]?.id);
      const children = group.filter((_, i) => paths[i]![0]?.id === tag.id);
      const scoped = scopeName(
        name,
        parent?.name,
        children.map((child) => child.name),
      );
      if (scoped !== name) {
        labels.set(tag.id, scoped);
        continue;
      }
      // 不同分支的紧邻父级也可能同名，只取最近能说明区别的一级。
      const context = ancestors.find(
        ({ displayName }, depth) =>
          displayName !== name &&
          paths.every(
            (path, i) =>
              i === position ||
              path[depth]?.displayName.toLowerCase() !== displayName.toLowerCase(),
          ),
      );
      if (context) labels.set(tag.id, `${context.displayName} · ${name}`);
    }
  }
  return tags.map((tag) => {
    const label = labels.get(tag.id);
    return label ? { ...tag, name: label } : tag;
  });
}
