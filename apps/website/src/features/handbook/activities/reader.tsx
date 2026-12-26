import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Link, useElementScrollRestoration } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { activityGuidePages, activityLocation, relatedLocation, treasureAnchor } from "../location";
import { activityLabels, activityTool, type ActivitiesData, type ActivitySelection } from "./model";
import { GatheringContent } from "./gathering/content";
import { HangoutRewardContent } from "./hangouts/reward-list";
import { GuideLinks } from "../guide-links";

export function ActivityReader({
  selected,
  guide,
  input,
  gathering,
  hangouts,
  onSelect,
  children,
}: ActivitiesData & {
  selected: ActivitySelection;
  guide: GuideView;
  input: GuideInput;
  onSelect: (result: ActivitySelection) => void;
  children: ReactNode;
}) {
  const { activity, item, source, anchor } = selected;
  const tool = activityTool(activity);
  const title = activityLabels[activity]();
  const scroll = useRef<HTMLDivElement>(null);
  const scrollId = `handbook-activity-${activity}-${source ?? ""}-${item ?? ""}-${encodeURIComponent(anchor ?? "")}`;
  const restored = useElementScrollRestoration({ id: scrollId });
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    viewport.scrollTop = restored?.scrollY ?? 0;
    if (!restored)
      viewport
        .querySelector("[data-current]")
        ?.scrollIntoView({ block: anchor ? "start" : "nearest" });
  }, [scrollId, restored, anchor]);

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
            <HangoutRewardContent data={hangouts} itemId={item} anchor={anchor} />
          ) : (
            <GatheringContent groups={gathering} selection={selected} onSelect={onSelect} />
          )}
          {(activity === "digging" || activity === "hangouts") && hangouts.treasure && (
            <Link
              {...relatedLocation(
                activityLocation(activity === "digging" ? "hangouts" : "digging"),
              )}
              hash={activity === "digging" ? treasureAnchor : undefined}
              className="control-row -mx-2 flex min-h-9 w-fit max-w-full items-center gap-1 rounded-lg px-2 link-label"
            >
              {activity === "digging"
                ? [m.handbook_hangouts(), m.hangout_treasure()].join(" · ")
                : m.handbook_digging()}
              <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
            </Link>
          )}
          <div className="border-t border-dashed pt-3">
            <GuideLinks pages={activityGuidePages[activity]} handbook={{ guide, input }} />
          </div>
        </div>
      </div>
    </>
  );
}
