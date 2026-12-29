import type { DatasetLocale } from "../common/identity.ts";
import type { Dataset } from "./index.ts";

export function datasetFile(locale: DatasetLocale): string {
  return `${locale}/dataset.json`;
}

// 这里只比较跨语言不变的身份。界面指引等正文在不同语言中可以有不同结构。
export function assertDatasetLocale(dataset: Dataset, locale: DatasetLocale, base: Dataset) {
  if (dataset.context.locale !== locale) throw new Error(`数据集语言不符：${locale}`);
  if (
    dataset.context.datasetId !== base.context.datasetId ||
    (Object.keys(base.source) as (keyof Dataset["source"])[]).some(
      (key) => dataset.source[key] !== base.source[key],
    )
  )
    throw new Error(`资料集来源不符：${locale}`);
  const tags = dataset.gameplayTags.tags;
  const originals = base.gameplayTags.tags;
  if (tags.length !== originals.length) throw new Error(`玩法标签数量不符：${locale}`);
  for (const [index, { id, internalName, parentId }] of originals.entries()) {
    const tag = tags[index]!;
    if (tag.id !== id || tag.internalName !== internalName || tag.parentId !== parentId)
      throw new Error(`玩法标签身份或层级不符：${locale}/gameplayTags/${id}`);
  }
  for (const group of ["items", "collections"] as const) {
    const entries = dataset.catalog[group];
    const expected = base.catalog[group];
    if (entries.length !== expected.length)
      throw new Error(`目录条目数量不符：${locale}/catalog.${group}`);
    for (const [index, original] of expected.entries()) {
      const entry = entries[index]!;
      const address = `${locale}/catalog.${group}/${original.id}`;
      if (
        entry.id !== original.id ||
        ("kind" in entry ? entry.kind : entry.memberKind) !==
          ("kind" in original ? original.kind : original.memberKind)
      )
        throw new Error(`目录条目身份或顺序不符：${address}`);
      if ("tagIds" in original) {
        const ids = "tagIds" in entry ? entry.tagIds : [];
        if (ids.length !== original.tagIds.length || original.tagIds.some((id, i) => ids[i] !== id))
          throw new Error(`物品玩法标签不符：${address}`);
      }
      const hints = "acquisitionHints" in entry ? entry.acquisitionHints : undefined;
      const sources = "acquisitionHints" in original ? original.acquisitionHints : undefined;
      if (
        hints?.length !== sources?.length ||
        sources?.some(({ sourceId }, position) => hints?.[position]?.sourceId !== sourceId)
      )
        throw new Error(`获取提示身份或顺序不符：${address}`);
      const missing = sources?.find(
        ({ label }, position) => label !== null && hints?.[position]?.label === null,
      );
      if (missing)
        throw new Error(`获取提示缺少译文：${address}/acquisitionHints/${missing.sourceId}`);
    }
  }
}
