import { m } from "@/paraglide/messages.js";
import type { GameplayTag } from "@loomix/schema/gameplay-tags";
import { detailTagLabels } from "../filters/tag-labels";
import { omnidexSearchForTag } from "../browse/search";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { formatFurnitureSize, furnitureSizeTagName } from "@/features/furniture/size";
import type { OmnidexEntryRow, OmnidexIndex } from "../data/omnidex";

export type OverviewTag = { id: number; name: string; filterable: boolean };
type TagGroup = { label: string; tags: OverviewTag[]; classification?: boolean };
type DirectTag = { path: GameplayTag[]; tag: OverviewTag };
type ItemRecord = Exclude<OmnidexEntryRow["record"], { memberKind: string }>;
type DetailTags = {
  origin: OverviewTag[];
  furnitureType: OverviewTag[];
  furnitureSize: OverviewTag[];
};

export function omnidexTagField(label: string, tags: readonly OverviewTag[]): DetailField {
  return {
    kind: "tags",
    label,
    value: tags.map(({ id, name, filterable }) => ({
      key: id,
      name,
      destination: filterable ? { to: "/omnidex", search: omnidexSearchForTag(id) } : undefined,
    })),
  };
}

function mostSpecific(candidates: DirectTag[]) {
  const tags = candidates.filter(({ tag }) => tag.filterable);
  const parents = new Set(tags.flatMap(({ path }) => path.slice(0, -1).map(({ id }) => id)));
  return tags.filter(({ path }) => !parents.has(path.at(-1)!.id)).map(({ tag }) => tag);
}

function primaryTags(record: ItemRecord, direct: DirectTag[]) {
  const branch = (root: string) => direct.filter(({ path }) => path[0].internalName === root);
  const tagGroups: TagGroup[] = [];
  const add = (label: string, tags: OverviewTag[], classification?: boolean) => {
    if (tags.length) tagGroups.push({ label, tags, classification });
  };

  let colors = branch("颜色").map(({ tag }) => tag);
  if (record.kind === "plant" && record.flowerColorTagIds?.length) {
    const ids = new Set(record.flowerColorTagIds);
    add(
      m.label_flower_color(),
      colors.filter((tag) => ids.has(tag.id)),
    );
    colors = colors.filter((tag) => !ids.has(tag.id));
  }
  add(m.color(), colors);
  add(
    m.material(),
    branch("材质").map(({ tag }) => tag),
  );
  add(
    m.style(),
    branch("艺术风格").map(({ tag }) => tag),
  );

  const detailTags: DetailTags = {
    origin:
      record.kind === "plant" || record.kind === "dish"
        ? branch("产区分类").map(({ tag }) => tag)
        : [],
    furnitureType: [],
    furnitureSize: [],
  };
  if (record.kind === "dish") {
    add(
      m.food_category(),
      mostSpecific(
        branch("食物").filter(
          ({ path }) => path[1]?.internalName === "食品分类" && path.length > 2,
        ),
      ),
      true,
    );
    add(
      m.ingredient_traits(),
      mostSpecific(branch("烹饪原料").filter(({ path }) => path.length > 1)),
    );
  }
  if (
    record.kind === "clothing" ||
    record.kind === "appearance" ||
    record.kind === "neighborOutfit"
  )
    add(
      m.outfit_design(),
      mostSpecific(branch("服装").filter(({ path }) => path.length > 2)),
      true,
    );
  if (record.kind === "creature")
    add(
      m.creature_type(),
      mostSpecific(branch("生物").filter(({ path }) => path.length > 3)),
      true,
    );
  if (record.kind === "furniture") {
    detailTags.furnitureType = mostSpecific(
      branch("家具").filter(({ path }) => path.length > 2 && path[1].internalName !== "放置方式"),
    );
    if (record.size) {
      const sizeName = furnitureSizeTagName(record.size.width, record.size.depth);
      const match = branch("尺寸").find(
        ({ tag, path }) => tag.filterable && path.at(-1)?.internalName === sizeName,
      );
      if (match)
        detailTags.furnitureSize.push({ ...match.tag, name: formatFurnitureSize(record.size) });
    }
  }
  return { tagGroups, detailTags };
}

export function overviewTags(data: OmnidexIndex, record: ItemRecord) {
  const direct = [...new Set(record.tagIds)].flatMap((id) => {
    const name = data.tagIndex.get(id).displayName;
    if (!name) return [];
    const option = data.tags.visibleOption(id);
    return [
      {
        path: data.tagIndex.ancestors(id).reverse(),
        tag: { id, name: option?.label ?? name, filterable: !!option },
      },
    ];
  });
  const { tagGroups, detailTags } = primaryTags(record, direct);
  const shown = new Set([
    ...tagGroups.flatMap((group) => group.tags.map((tag) => tag.id)),
    ...Object.values(detailTags)
      .flat()
      .map((tag) => tag.id),
  ]);
  // 「虚拟道具」只用于列表筛选，详情保留货币、限时道具等更具体的用途。
  const remaining = direct.filter(
    ({ tag }) => tag.filterable && tag.id !== 45 && !shown.has(tag.id),
  );
  return {
    tagGroups,
    detailTags,
    otherTags: detailTagLabels(
      remaining.map(({ tag }) => tag),
      data.tagIndex,
    ),
  };
}
