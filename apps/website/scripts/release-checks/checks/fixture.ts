import type { GameplayTag } from "@loomix/schema/gameplay-tags";

export interface TagFilterFixture {
  tags: GameplayTag[];
  records: { id: number; tagIds: number[] }[];
}

function tag(
  id: number,
  internalName: string,
  parentId: number | null,
  displayName: string | null = null,
): GameplayTag {
  return { id, internalName, parentId, displayName };
}

export function allFilterFixture(): TagFilterFixture {
  const tags: GameplayTag[] = [];
  const records: TagFilterFixture["records"] = [];
  let nextId = 1;
  for (const rootName of ["颜色", "食材", "新增分支"]) {
    const rootId = nextId++;
    tags.push(tag(rootId, rootName, null, rootName));
    const childId = nextId++;
    tags.push(tag(childId, `${rootName}_子项`, rootId, `${rootName}子项`));
    records.push({ id: rootId, tagIds: [childId] });
  }
  return { tags, records };
}

export function ingredientFixture(): TagFilterFixture {
  const tags: GameplayTag[] = [tag(1, "食材", null, "食材")];
  const records: TagFilterFixture["records"] = [];
  let nextId = 2;
  for (const label of ["荤菜", "素菜", "原料", "不宜使用", "颜色", "品阶"]) {
    const name = `食材_${label}`;
    const containerId = nextId++;
    tags.push(tag(containerId, name, 1, label));
    const childId = nextId++;
    tags.push(tag(childId, `${name}_子项`, containerId, `${label}子项`));
    records.push({ id: childId, tagIds: [childId] });
  }
  return { tags, records };
}
