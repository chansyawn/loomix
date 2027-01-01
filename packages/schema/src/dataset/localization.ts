import type { DatasetLocale } from "../common/identity.ts";
import type { Dataset } from "./index.ts";

export function datasetFile(locale: DatasetLocale): string {
  return `${locale}/dataset.json`;
}

// 跨语言复用的纯数据允许对象键顺序不同，数组顺序必须保持一致。
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameData(Reflect.get(a, key), Reflect.get(b, key)))
  );
}

// 只比较与语言无关的配置和身份。界面指引等正文在不同语言中可以有不同结构。
export function assertDatasetLocale(dataset: Dataset, locale: DatasetLocale, base: Dataset) {
  if (dataset.context.locale !== locale) throw new Error(`数据集语言不符：${locale}`);
  if (
    dataset.context.datasetId !== base.context.datasetId ||
    (Object.keys(base.source) as (keyof Dataset["source"])[]).some(
      (key) => dataset.source[key] !== base.source[key],
    )
  )
    throw new Error(`资料集来源不符：${locale}`);
  const offers = (source: Dataset) =>
    source.catalog.purchaseOffers.map(({ note: _note, ...offer }) => offer);
  if (!sameData(offers(dataset), offers(base)))
    throw new Error(`购买报价或货币依据不符：${locale}/catalog.purchaseOffers`);
  for (const key of ["roads", "decalGroups"] as const) {
    const links = (source: Dataset) =>
      source.construction[key].map(({ id, unlockItemId }) => [id, unlockItemId]);
    if (!sameData(links(dataset), links(base)))
      throw new Error(`建设样式或解锁物品不符：${locale}/construction.${key}`);
  }
  const tags = dataset.gameplayTags.tags;
  const originals = base.gameplayTags.tags;
  if (tags.length !== originals.length) throw new Error(`玩法标签数量不符：${locale}`);
  for (const [index, { id, internalName, parentId }] of originals.entries()) {
    const tag = tags[index]!;
    if (tag.id !== id || tag.internalName !== internalName || tag.parentId !== parentId)
      throw new Error(`玩法标签身份或层级不符：${locale}/gameplayTags/${id}`);
  }
  if (!sameData(dataset.neighbors.rewardEvents, base.neighbors.rewardEvents))
    throw new Error(`友邻奖励事件不符：${locale}/neighbors.rewardEvents`);
  const unlocks = (source: Dataset) =>
    source.neighbors.commonUnlocks.map(({ unlockLevel, unlocksExclusiveTitles }) => ({
      unlockLevel,
      unlocksExclusiveTitles,
    }));
  if (!sameData(unlocks(dataset), unlocks(base)))
    throw new Error(`友邻共通解锁不符：${locale}/neighbors.commonUnlocks`);
  const exclusive = (source: Dataset) =>
    source.neighbors.neighbors.map(({ id, exclusiveRewards }) => ({ id, exclusiveRewards }));
  if (!sameData(exclusive(dataset), exclusive(base)))
    throw new Error(`友邻专属奖励不符：${locale}/neighbors.neighbors`);
  if (!sameData(dataset.hairDyeing.flowerCosts, base.hairDyeing.flowerCosts))
    throw new Error(`染发用量不符：${locale}/hairDyeing.flowerCosts`);
  for (const key of ["flowerInputs", "flowerRules"] as const)
    if (!sameData(dataset.hairDyeing[key], base.hairDyeing[key]))
      throw new Error(`染发配色不符：${locale}/hairDyeing.${key}`);
  if (!sameData(dataset.catalog.gathering, base.catalog.gathering))
    throw new Error(`采集组或产物不符：${locale}/catalog.gathering`);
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
      if (
        "fruitItemId" in original &&
        (!("fruitItemId" in entry) || entry.fruitItemId !== original.fruitItemId)
      )
        throw new Error(`树木果实不符：${address}`);
      if (
        "plantType" in original &&
        original.plantType === "flower" &&
        (!("plantType" in entry) ||
          entry.plantType !== "flower" ||
          entry.rarity !== original.rarity)
      )
        throw new Error(`染发花材品质不符：${address}`);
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
