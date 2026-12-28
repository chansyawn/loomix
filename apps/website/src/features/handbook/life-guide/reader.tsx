import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import type { GuideInput } from "@loomix/schema/life-guide";
import { KeyboardIcon, SmartphoneIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import styles from "@/features/wiki-pages/anchor.module.css";
import type { Article, GuideSection } from "./search";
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
      size="sm"
      className="max-w-full flex-wrap"
      aria-label={m.life_guide_input()}
      value={[input]}
      onValueChange={([next]) => {
        if (next === "keyboard" || next === "touch") {
          onInput(next);
        }
      }}
    >
      <ToggleGroupItem value="keyboard">
        <KeyboardIcon aria-hidden className="@max-xs/reader:hidden" />
        {m.life_guide_keyboard()}
      </ToggleGroupItem>
      <ToggleGroupItem value="touch">
        <SmartphoneIcon aria-hidden className="@max-xs/reader:hidden" />
        {m.life_guide_touch()}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

export function GuideReader({
  article,
  page,
  offsets,
  input,
  markTarget,
  onInput,
  children,
}: {
  article: Article;
  page: number;
  offsets: Map<string, number>;
  input: GuideInput;
  markTarget: boolean;
  onInput: (input: GuideInput) => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        {children}
        <span className="hidden items-center gap-1.5 type-name text-muted-foreground @3xl/page:flex">
          <ResourceImage
            image={article.category.icon}
            alt=""
            variant="sticker"
            className="size-6"
          />
          {article.category.name}
        </span>
        {article.switchable && <GuideInputSwitch input={input} onInput={onInput} />}
      </div>
      <GuidePages
        key={`${page}/${input}`}
        input={input}
        article={article}
        offsets={offsets}
        page={page}
        markTarget={markTarget}
      />
    </>
  );
}

function GuidePages({
  article,
  page,
  offsets,
  input,
  markTarget,
}: {
  article: Article;
  input: GuideInput;
  page: number;
  offsets: Map<string, number>;
  markTarget: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const scrollId = `handbook-guide-${page}-${input}`;
  const restored = useElementScrollRestoration({ id: scrollId });
  const initialOffset = useRef(restored?.scrollY);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    viewport.scrollTop =
      initialOffset.current ?? offsets.get(scrollId) ?? section.current?.offsetTop ?? 0;
    return () => {
      offsets.set(scrollId, viewport.scrollTop);
    };
  }, [offsets, scrollId]);
  return (
    <div
      className="@container-size relative -mx-1 min-h-0 flex-1 overflow-y-auto px-1 focus-visible:control-focus-inset"
      role="region"
      aria-label={article.pages[0]!.title}
      tabIndex={0}
      ref={scroll}
      data-scroll-restoration-id={scrollId}
    >
      <GuideSections
        pages={article.pages}
        target={page}
        section={section}
        markTarget={markTarget}
      />
    </div>
  );
}

function continuesText(previous?: GuideSection, next?: GuideSection) {
  return (
    previous &&
    next &&
    previous.title === next.title &&
    !previous.image &&
    !previous.video &&
    !next.image &&
    !next.video
  );
}

export function GuideSections({
  pages,
  target,
  section,
  markTarget,
  hideTitle,
}: {
  pages: GuideSection[];
  target?: number;
  section?: React.RefObject<HTMLElement | null>;
  markTarget?: boolean;
  hideTitle?: boolean;
}) {
  const playing = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    function pauseWhenHidden(event: Event) {
      const video = playing.current;
      if (!video || video.paused) return;
      // 目录抽屉和全站搜索会遮住正文，但视频仍在滚动视口内。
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
    <div className="mx-auto max-w-184 divide-y divide-dashed pb-2">
      {pages.map((part, index) => (
        <section
          key={part.id}
          ref={target === part.id ? section : null}
          className={cn(
            "flex min-w-0 flex-col gap-3 py-5 first:pt-0 last:pb-1",
            continuesText(pages[index - 1], part) && "pt-1",
            continuesText(part, pages[index + 1]) && "border-b-0 pb-1",
            markTarget && pages.length > 1 && part.id === target && styles.anchorHighlight,
          )}
        >
          {(!hideTitle || index > 0) && part.title !== pages[index - 1]?.title && (
            <h2 className="type-section wrap-anywhere">{part.title}</h2>
          )}
          {part.image && (
            <ResourceImage
              variant="illustration"
              image={part.image}
              alt={part.title}
              className="mx-auto aspect-video w-full max-w-[calc(var(--guide-media-height,100cqh)*16/9)] overflow-hidden rounded-xl"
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
          <p className="type-reading wrap-anywhere whitespace-pre-line">
            <GuideInstructions body={part.body} />
          </p>
          {target && <RelatedActivities page={part.id} />}
        </section>
      ))}
    </div>
  );
}
