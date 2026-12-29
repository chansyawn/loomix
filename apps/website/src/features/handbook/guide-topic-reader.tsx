import type { GuideInput } from "@loomix/schema/life-guide";
import { useLayoutEffect, useRef } from "react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { GuideBlock, GuideContent, type LocalGuide } from "./guide-content";
import type { instructionTopics } from "./guide-pages";
import { HandbookLink } from "./handbook-link";
import { guideLocation } from "./life-guide/location";
import { GuideInputSwitch, GuideSections } from "./life-guide/reader";

export type GuideTopic =
  | (LocalGuide & { id: "local" })
  | (ReturnType<typeof instructionTopics>[number] & { title: string });

export type TopicPositions = Map<string, { section: number; progress: number }>;

function TopicBody({
  topic,
  hideTitle,
  scrollId,
  positions,
}: {
  topic: GuideTopic;
  hideTitle: boolean;
  scrollId: string;
  positions: TopicPositions;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    // 图文随窗口宽度重排。按小节内的相对位置恢复，避免横竖屏切换后跳到其他步骤。
    const sections = [...viewport.querySelectorAll<HTMLElement>("[data-guide-section]")];
    const remember = () => {
      const top = viewport.scrollTop;
      const section = sections.findIndex((block) => block.offsetTop + block.offsetHeight > top);
      const block = sections[section];
      if (!block?.offsetHeight) return;
      positions.set(scrollId, { section, progress: (top - block.offsetTop) / block.offsetHeight });
    };
    const restore = () => {
      const position = positions.get(scrollId);
      if (!position) return;
      const block = sections[position.section];
      if (block) viewport.scrollTop = block.offsetTop + block.offsetHeight * position.progress;
    };
    restore();
    const observer = new ResizeObserver(restore);
    observer.observe(viewport);
    viewport.addEventListener("scroll", remember);
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", remember);
      remember();
    };
  }, [positions, scrollId]);
  return (
    <div
      ref={scroll}
      role="region"
      aria-label={topic.title}
      tabIndex={0}
      className={cn(
        "relative -mx-3 min-h-0 scroll-py-4 overflow-y-auto overscroll-contain px-3 scroll-fade-4 focus-visible:control-focus-inset supports-[animation-timeline:scroll()]:scroll-fade-b",
        topic.id !== "local" && "@container-size flex-1",
      )}
    >
      {topic.id === "local" ? (
        <>
          {!hideTitle && <h3 className="mb-2 type-title wrap-anywhere">{topic.title}</h3>}
          <GuideContent>
            {topic.sections.map((section, index) => (
              <GuideBlock key={section.heading ?? index} {...section} />
            ))}
          </GuideContent>
        </>
      ) : (
        <GuideSections pages={topic.pages} hideTitle={hideTitle} />
      )}
    </div>
  );
}

export function GuideTopicReader({
  topic,
  hideTitle,
  input,
  onInput,
  positions,
}: {
  topic: GuideTopic;
  hideTitle: boolean;
  input: GuideInput;
  onInput: (input: GuideInput) => void;
  positions: TopicPositions;
}) {
  const device = topic.id !== "local" && topic.switchable ? input : undefined;
  const scrollId = device ? `${topic.id}/${device}` : String(topic.id);
  return (
    <>
      <TopicBody
        key={scrollId}
        topic={topic}
        hideTitle={hideTitle}
        scrollId={scrollId}
        positions={positions}
      />
      {topic.id !== "local" && (
        <div className="flex shrink-0 items-center gap-2 border-t border-dashed pt-2">
          {device && <GuideInputSwitch input={device} onInput={onInput} />}
          <div className="ms-auto min-w-0">
            <HandbookLink
              destination={guideLocation(topic.id, device)}
              label={m.open_game_guide()}
            />
          </div>
        </div>
      )}
    </>
  );
}
