import { activityGuidePages, activityIds } from "../../../src/features/handbook/location.ts";
import type { ReleaseCheck, ReleaseCheckIssue } from "../types.ts";

export const handbookCheck: ReleaseCheck = {
  id: "handbook/activities",
  run({ dataset: { catalog, lifeGuide } }) {
    const issues: ReleaseCheckIssue[] = [];
    const pages = new Set(lifeGuide.pages.map((page) => page.id));
    for (const activity of activityIds) {
      const available =
        activity === "hangouts"
          ? catalog.hangoutGames.length > 0
          : catalog.gathering.some((group) => group.activity === activity);
      if (!available) issues.push({ path: activity, message: "手册玩法缺少奖励资料" });
      for (const id of activityGuidePages[activity])
        if (!pages.has(id))
          issues.push({
            path: `${activity}/${id}`,
            message: "关联的生活指南分页已移除，请复核玩法链接",
          });
    }
    return { issues };
  },
};
