import { useEffectEvent, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { useElementScrollRestoration, useRouterState } from "@tanstack/react-router";
import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView, ActivitiesView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { anchorScrollTop } from "@/features/site-shell/page-scroll";
import styles from "@/features/wiki-pages/anchor.module.css";
import { activityGuidePages, activityLocation } from "../location";
import { activityLabels, activityTool, type ActivitySelection } from "./model";
import { AbilityComparison } from "./abilities";
import type { CardExpansion } from "./gathering/comparison";
import { GatheringContent } from "./gathering/content";
import { HangoutRewardContent } from "./hangouts/reward-list";
import { treasureLocation } from "./hangouts/location";
import { RelatedGuides } from "../guide-links";
import { HandbookLink } from "../handbook-link";
import readerStyles from "./reader.module.css";

export function locateActivity(viewport: HTMLElement, anchor: string) {
  // 同一掉落物可在多组出现。只在正文内滚动，重复点选时重新播放高亮。
  const targets = viewport.querySelectorAll<HTMLElement>(
    `[data-activity-anchor="${CSS.escape(anchor)}"]`,
  );
  const clear = () => {
    for (const target of targets) target.classList.remove(styles.anchorHighlight);
  };
  clear();
  const target = targets[0];
  // 首屏能显示的行保留筛选栏和概率说明，其余行留出上下文方便对照。
  const top = target ? anchorScrollTop(viewport, target) : 0;
  viewport.scrollTop = target?.closest("table")
    ? Math.max(0, top - viewport.clientHeight / 3)
    : top;
  for (const target of targets) target.classList.add(styles.anchorHighlight);
  return clear;
}

export function ActivityReader({
  scroll,
  selected,
  guide,
  input,
  activities: { hangouts, abilities, gathering },
  offsets,
  expansion,
  onSelect,
  children,
}: {
  activities: ActivitiesView;
  offsets: Map<string, number>;
  scroll: RefObject<HTMLDivElement | null>;
  selected: ActivitySelection;
  guide: GuideView;
  input: GuideInput;
  expansion: CardExpansion;
  onSelect: (selection: ActivitySelection) => void;
  children: ReactNode;
}) {
  const { activity, drop, anchor } = selected;
  const tool = activityTool(activity);
  const title = activityLabels[activity]();
  const scrollId = `handbook-activity-${activity}-${drop ?? ""}-${encodeURIComponent(anchor ?? "")}`;
  const historyIndex = useRouterState({ select: ({ location }) => location.state.__TSR_index });
  const restored = useElementScrollRestoration({ id: scrollId });
  const savedOffset = useEffectEvent(() => restored?.scrollY);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    const offset = savedOffset() ?? offsets.get(scrollId);
    const clear = offset === undefined && anchor ? locateActivity(viewport, anchor) : undefined;
    if (!clear) viewport.scrollTop = offset ?? 0;
    return () => {
      offsets.set(scrollId, viewport.scrollTop);
      clear?.();
    };
  }, [scroll, scrollId, anchor, historyIndex, offsets]);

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
        className={`${readerStyles.reader} @container -mx-2.5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 focus-visible:control-focus-inset`}
      >
        <div className="mx-auto grid max-w-184 gap-4 pb-2 wrap-anywhere hyphens-auto">
          {activity === "abilities" ? (
            <AbilityComparison neighbors={abilities} />
          ) : activity === "hangouts" ? (
            <HangoutRewardContent data={hangouts} />
          ) : (
            <GatheringContent
              groups={gathering}
              selection={selected}
              expansion={expansion}
              onSelect={onSelect}
            />
          )}
          {(activity === "digging" || activity === "hangouts") && hangouts.treasure && (
            <HandbookLink
              destination={
                activity === "digging" ? treasureLocation() : activityLocation("digging")
              }
              label={
                activity === "digging"
                  ? [m.handbook_hangouts(), m.hangout_treasure()].join(" · ")
                  : m.handbook_digging()
              }
            />
          )}
          <RelatedGuides pages={activityGuidePages[activity]} guide={guide} input={input} />
        </div>
      </div>
    </>
  );
}
