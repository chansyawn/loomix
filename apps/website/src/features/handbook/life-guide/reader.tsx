import { useLayoutEffect, useRef } from "react";
import type { GuideInput } from "@loomix/schema/life-guide";
import { KeyboardIcon, SmartphoneIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { m } from "@/paraglide/messages.js";
import { GuideBlock, GuideContent } from "../guide-content";
import type { GuideSection } from "./search";
import { GuideInstructions } from "./instructions";
import { RelatedActivities } from "../activities/related";
import { GuideVideo } from "./video";

export function GuideInputSwitch({
  input,
  onInput,
}: {
  input: GuideInput;
  onInput: (input: GuideInput) => void;
}) {
  return (
    <ToggleGroup
      className="max-w-full shrink-0 flex-wrap"
      aria-label={m.life_guide_input()}
      value={[input]}
      onValueChange={([next]) => {
        if (next === "keyboard" || next === "touch") {
          onInput(next);
        }
      }}
    >
      <ToggleGroupItem value="keyboard" title={m.life_guide_keyboard()}>
        <KeyboardIcon aria-hidden />
        <span className="@max-4xl/page:sr-only @max-lg/reader:sr-only">
          {m.life_guide_keyboard()}
        </span>
      </ToggleGroupItem>
      <ToggleGroupItem value="touch" title={m.life_guide_touch()}>
        <SmartphoneIcon aria-hidden />
        <span className="@max-4xl/page:sr-only @max-lg/reader:sr-only">{m.life_guide_touch()}</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export function GuideSections({
  pages,
  target,
  markTarget,
  hideTitle,
}: {
  pages: GuideSection[];
  target?: number;
  markTarget?: boolean;
  hideTitle?: boolean;
}) {
  const playing = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    function pauseWhenHidden(event: Event) {
      const video = playing.current;
      if (!video || video.paused) return;
      // 说明弹窗和全站搜索会遮住正文，但视频仍在滚动视口内。
      const target = event.target;
      const dialog = target instanceof Element && target.closest('[role="dialog"]');
      if (document.hidden || (dialog && !dialog.contains(video))) {
        video.pause();
      }
    }
    document.addEventListener("visibilitychange", pauseWhenHidden);
    document.addEventListener("focusin", pauseWhenHidden, true);
    return () => {
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      document.removeEventListener("focusin", pauseWhenHidden, true);
    };
  }, []);

  function onPlay(video: HTMLVideoElement) {
    if (playing.current !== video) playing.current?.pause();
    playing.current = video;
  }
  return (
    <GuideContent>
      {pages.map((part, index) => (
        <GuideBlock
          key={part.id}
          page={part.id}
          highlighted={markTarget && pages.length > 1 && part.id === target}
          heading={
            (!hideTitle || index > 0) && part.title !== pages[index - 1]?.title
              ? part.title
              : undefined
          }
          media={
            <>
              {part.image && (
                <ResourceImage
                  variant="illustration"
                  image={part.image}
                  alt={part.title}
                  className="mx-auto aspect-video w-full max-w-[calc(var(--guide-image-height,100cqh)*16/9)] overflow-hidden rounded-xl"
                />
              )}
              {part.video && (
                <GuideVideo
                  key={part.video.file}
                  video={part.video}
                  title={part.title}
                  page={index + 1}
                  onPlay={onPlay}
                />
              )}
            </>
          }
          body={
            <p className="whitespace-pre-line">
              <GuideInstructions body={part.body} />
            </p>
          }
        >
          {target && <RelatedActivities page={part.id} />}
        </GuideBlock>
      ))}
    </GuideContent>
  );
}
