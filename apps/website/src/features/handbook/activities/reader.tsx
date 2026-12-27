import { useEffectEvent, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { useElementScrollRestoration, useRouterState } from "@tanstack/react-router";
import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { anchorScrollTop } from "@/features/site-shell/page-scroll";
import styles from "@/features/wiki-pages/anchor.module.css";
import { activityGuidePages, activityLocation, relatedLocation } from "../location";
import { activityLabels, activityTool, type ActivitiesData, type ActivitySelection } from "./model";
import { GatheringContent } from "./gathering/content";
import { HangoutRewardContent } from "./hangouts/reward-list";
import { treasureLocation } from "./hangouts/location";
import { GuideLinks } from "../guide-links";
import { HandbookLink } from "../handbook-link";

export function locateActivity(viewport: HTMLElement, anchor: string) {
  // 同一掉落物可在多组出现。只在正文内滚动，重复点选时重新播放高亮。
  const targets = viewport.querySelectorAll<HTMLElement>(
    `[data-activity-anchor="${CSS.escape(anchor)}"]`,
  );
  const clear = () => {
    for (const target of targets) target.classList.remove(styles.anchorHighlight);
  };
  clear();
  viewport.scrollTop = targets[0] ? anchorScrollTop(viewport, targets[0]) : 0;
  for (const target of targets) target.classList.add(styles.anchorHighlight);
  return clear;
}

export function ActivityReader({
  scroll,
  selected,
  guide,
  input,
  gathering,
  hangouts,
  onSelect,
  children,
}: ActivitiesData & {
  scroll: RefObject<HTMLDivElement | null>;
  selected: ActivitySelection;
  guide: GuideView;
  input: GuideInput;
  onSelect: (result: ActivitySelection) => void;
  children: ReactNode;
}) {
  const { activity, tree, anchor } = selected;
  const tool = activityTool(activity);
  const title = activityLabels[activity]();
  const scrollId = `handbook-activity-${activity}-${tree ?? ""}-${encodeURIComponent(anchor ?? "")}`;
  const historyIndex = useRouterState({ select: ({ location }) => location.state.__TSR_index });
  const restored = useElementScrollRestoration({ id: scrollId });
  const savedOffset = useEffectEvent(() => restored?.scrollY);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    const offset = savedOffset();
    if (offset === undefined && anchor) return locateActivity(viewport, anchor);
    viewport.scrollTop = offset ?? 0;
    if (offset === undefined)
      viewport.querySelector("[data-activity-selection]")?.scrollIntoView({ block: "nearest" });
  }, [scroll, scrollId, anchor, historyIndex]);

  return (
    <>
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        {children}
        <h2 className="min-w-0 flex-1 type-section wrap-anywhere">{title}</h2>
        {tool && (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="type-caption text-muted-foreground">{m.handbook_tool()}</span>
            <span className="type-name">{tool}</span>
          </div>
        )}
      </div>
      <div
        ref={scroll}
        data-scroll-restoration-id={scrollId}
        role="region"
        aria-label={title}
        tabIndex={0}
        className="@container -mx-2.5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 focus-visible:control-focus-inset"
      >
        <div className="mx-auto grid max-w-184 gap-4 pb-2 wrap-anywhere hyphens-auto">
          {activity === "hangouts" ? (
            <HangoutRewardContent data={hangouts} />
          ) : (
            <GatheringContent groups={gathering} selection={selected} onSelect={onSelect} />
          )}
          {(activity === "digging" || activity === "hangouts") && hangouts.treasure && (
            <HandbookLink
              destination={relatedLocation(
                activity === "digging" ? treasureLocation() : activityLocation("digging"),
              )}
              label={
                activity === "digging"
                  ? [m.handbook_hangouts(), m.hangout_treasure()].join(" · ")
                  : m.handbook_digging()
              }
            />
          )}
          <div className="border-t border-dashed pt-3">
            <GuideLinks pages={activityGuidePages[activity]} handbook={{ guide, input }} />
          </div>
        </div>
      </div>
    </>
  );
}
