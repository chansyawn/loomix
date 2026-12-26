import { guidePages } from "../handbook/guide-pages.ts";
import type { CreatureItem } from "./model";

// 客户端「动物」分支下的鱼、赶海生物和昆虫标签，子类沿用上级的捕获方式。
const captureByTag = new Map([
  ["20", guidePages.fishing],
  ["21", guidePages.beachcombing],
  ["22", guidePages.catchingInsects],
]);

export function captureGuides(tags: readonly { value: string }[]) {
  const values = new Set(tags.map((tag) => tag.value));
  return [...captureByTag].flatMap(([value, guide]) => (values.has(value) ? [guide] : []));
}

export function creatureGuides({
  classificationTags,
  activeSeasons,
  activeTimes,
  activeWeather,
}: CreatureItem) {
  const capture = captureGuides(classificationTags);
  const seasonal =
    activeSeasons?.some(({ value }) => value !== "AllSeason") ||
    activeTimes?.some(({ value }) => value !== "Codex_Time_All") ||
    activeWeather?.some(({ value }) => value !== "WeatherMode_All");
  return [
    ...(capture.length === 1 ? capture : []),
    guidePages.tracking,
    ...(seasonal ? [guidePages.seasonAndWeather] : []),
  ];
}
