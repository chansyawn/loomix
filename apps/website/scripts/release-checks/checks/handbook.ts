import { guidePages, matchesGuidePage } from "../../../src/features/handbook/guide-pages.ts";
import { activityIds } from "../../../src/features/handbook/location.ts";
import type { ReleaseCheck, ReleaseCheckIssue } from "../types.ts";

export const handbookCheck: ReleaseCheck = {
  id: "handbook/activities",
  run({ dataset: { catalog, lifeGuide } }) {
    const issues: ReleaseCheckIssue[] = [];
    const pages = new Map(lifeGuide.pages.map((page) => [page.id, page]));
    for (const activity of activityIds) {
      const available =
        activity === "hangouts"
          ? catalog.hangoutGames.length > 0
          : catalog.gathering.some((group) => group.activity === activity);
      if (!available) issues.push({ path: activity, message: "手册玩法缺少奖励资料" });
    }
    for (const [name, target] of Object.entries(guidePages)) {
      const path = `${name}/${target.id}`;
      const page = pages.get(target.id);
      if (!page || !matchesGuidePage(target, page)) {
        issues.push({ path, message: "关联的生活指南分页已移除或归属、页码已变更，请复核链接" });
        continue;
      }
      for (const input of ["keyboard", "touch"] as const) {
        const content = page[input] ?? page.keyboard;
        if (!content.title.trim() || !content.body.some((span) => span.text.trim()))
          issues.push({ path: `${path}/${input}`, message: "关联的生活指南缺少标题或正文" });
      }
    }
    return { issues };
  },
};
