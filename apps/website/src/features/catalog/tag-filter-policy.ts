import { TAG_LABEL_OVERRIDES, TAG_LABEL_PREFIXES, type TagTreePolicy } from "../omnidex/tags.ts";

// 检查自动使用这些常量；策略语义变化时同步 apps/website/docs/tag-filter-policy.md。
export const TAG_FILTER_ROOT_NAMES = [
  "颜色",
  "材质",
  "艺术风格",
  "家具",
  "服装",
  "生物",
  "食物",
  "食材",
  "尺寸",
  "产区分类",
  "烹饪原料",
  "素材",
  "手持物",
] as const;

export const CATALOG_TAG_FILTER_POLICY: TagTreePolicy = {
  rootNames: TAG_FILTER_ROOT_NAMES,
  labelOverrides: { ...TAG_LABEL_OVERRIDES, 含原料父级: "含肉蛋奶" },
  labelPrefixes: TAG_LABEL_PREFIXES,
};
