import type { Dataset } from "@loomix/schema/dataset";
import { createWebsiteTagIndex } from "../../../src/features/omnidex/data/website-tags.ts";
import { projectTagFacet } from "../../../src/features/omnidex/data/tag-facets.ts";
import { indexCultivation } from "@loomix/game/cultivation";
import { captureGuides } from "../../../src/features/creatures/guides.ts";
import { guidePages, matchesGuidePage } from "../../../src/features/handbook/guide-pages.ts";
import { personalGuides } from "../../../src/features/neighbors/guides.ts";
import { jellyItemId } from "../../../src/features/shops/guides.ts";
import { activityIds } from "../../../src/features/handbook/location.ts";
import type { ReleaseCheck, ReleaseCheckIssue } from "../types.ts";

function checkGuidePages({ catalog, lifeGuide, neighbors }: Dataset, issues: ReleaseCheckIssue[]) {
  const pages = new Map(lifeGuide.pages.map((page) => [page.id, page]));
  for (const activity of activityIds) {
    const available =
      activity === "abilities"
        ? neighbors.neighbors.some(({ abilities }) => abilities.length)
        : activity === "hangouts"
          ? catalog.hangoutGames.length > 0
          : catalog.gathering.some((group) => group.activity === activity);
    if (!available) issues.push({ path: activity, message: "手册玩法缺少资料" });
  }
  for (const [name, target] of Object.entries(guidePages)) {
    const path = `${name}/${target.id}`;
    const page = pages.get(target.id);
    if (!page || !matchesGuidePage(target, page)) {
      issues.push({ path, message: "关联的游戏指南分页已移除或归属、页码已变更，请复核链接" });
      continue;
    }
    for (const input of ["keyboard", "touch"] as const) {
      const content = page[input] ?? page.keyboard;
      if (!content.title.trim() || !content.body.some((span) => span.text.trim()))
        issues.push({ path: `${path}/${input}`, message: "关联的游戏指南缺少标题或正文" });
    }
  }
}

function checkInteractions({ catalog, neighbors }: Dataset, issues: ReleaseCheckIssue[]) {
  if (
    !catalog.purchaseOffers.some(
      (offer) =>
        offer.shopId === "galacticBazaar" &&
        offer.currencyItemId === jellyItemId &&
        offer.deliveredItemId === 200007,
    )
  )
    issues.push({
      path: `items/${jellyItemId}`,
      message: "星空街市的魔术券兑换关系已变更，请复核街乐果冻指南",
    });
  for (const [id, { level, target }] of personalGuides) {
    const neighbor = neighbors.neighbors.find((entry) => entry.id === id);
    if (neighbor?.abilities.filter((ability) => ability.unlockLevel === level).length !== 1)
      issues.push({
        path: `neighbors/${id}/${target.id}`,
        message: `友邻的 ${level} 级专属能力缺失或有多个候选，请复核对应指南`,
      });
  }
}

function checkClassifications({ catalog, gameplayTags }: Dataset, issues: ReleaseCheckIssue[]) {
  const index = createWebsiteTagIndex(gameplayTags.tags);
  for (const item of catalog.items) {
    if (item.kind !== "creature") continue;
    const tags = projectTagFacet(index, item.tagIds, "动物");
    if (captureGuides(tags).length !== 1)
      issues.push({
        path: `creatures/${item.id}`,
        message: "生物的捕获教程缺失或存在多种匹配，请复核分类",
      });
  }
  const seeds = catalog.items.filter((item) => item.kind === "seed");
  const plants = new Map(
    catalog.items.filter((item) => item.kind === "plant").map((item) => [item.id, item]),
  );
  const cultivation = indexCultivation(seeds, plants, index);
  for (const seed of seeds)
    if (!cultivation.get(seed.id))
      issues.push({
        path: `seeds/${seed.id}`,
        message: "种子的种植类型无法确认，请复核生长配置与产物",
      });
  for (const item of catalog.items) {
    if (item.kind !== "cropPlant") continue;
    const colorful = item.tagIds.some((tag) =>
      index.ancestors(tag).some((parent) => parent.id === 1223778064),
    );
    const type = cultivation.get(item.id);
    if (
      !type ||
      type !== cultivation.get(item.harvestItemId) ||
      colorful !== (type === "colorfulKingCrop")
    )
      issues.push({
        path: `plants/${item.id}`,
        message: "植株与果实的成熟形态或焕彩果王分类不符，请复核种植教程",
      });
  }
}

export const handbookCheck: ReleaseCheck = {
  id: "handbook/activities",
  run({ dataset }) {
    const issues: ReleaseCheckIssue[] = [];
    checkGuidePages(dataset, issues);
    checkInteractions(dataset, issues);
    checkClassifications(dataset, issues);
    return {
      issues,
      summary: `${Object.keys(guidePages).length} 个关联分页，${personalGuides.size} 位友邻的专属互动`,
    };
  },
};
