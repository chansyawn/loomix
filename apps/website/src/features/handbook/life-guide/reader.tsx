import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useElementScrollRestoration } from "@tanstack/react-router";
import type { GuideInput } from "@loomix/schema/life-guide";
import { KeyboardIcon, SmartphoneIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { Kbd } from "@/ui/components/kbd";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { cn } from "@/ui/lib/utils";
import { m } from "@/paraglide/messages.js";
import type { Article, GuideSection } from "./search";
import { keyLabel } from "./page-text";
import { RelatedActivities } from "../activities/related";
import { GuideVideo } from "./video";

function Instructions({ body }: Pick<GuideSection, "body">) {
  return (
    <p className="type-reading wrap-anywhere whitespace-pre-line">
      {body.map(({ key, text, highlight, italic }, index) => (
        <span
          key={index}
          className={cn(highlight && "font-semibold text-link", italic && "italic")}
        >
          {key ? <Kbd className="mx-0.5">{keyLabel(text)}</Kbd> : text}
        </span>
      ))}
    </p>
  );
}

export function GuideReader({
  article,
  page,
  input,
  markTarget,
  onInput,
  children,
}: {
  article: Article;
  page: number;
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
        {article.switchable && (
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
        )}
      </div>
      <GuidePages
        key={`${page}/${input}`}
        input={input}
        article={article}
        page={page}
        markTarget={markTarget}
      />
    </>
  );
}

function GuidePages({
  article,
  page,
  input,
  markTarget,
}: {
  article: Article;
  input: GuideInput;
  page: number;
  markTarget: boolean;
}) {
  const playing = useRef<HTMLVideoElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const scrollId = `handbook-guide-${page}-${input}`;
  const restored = useElementScrollRestoration({ id: scrollId });
  const initialOffset = useRef(restored?.scrollY);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (viewport) viewport.scrollTop = initialOffset.current ?? section.current?.offsetTop ?? 0;
  }, [page]);
  useLayoutEffect(() => {
    function pauseWhenHidden(event: Event) {
      const video = playing.current;
      if (!video || video.paused) return;
      // 目录抽屉和全站搜索会遮住正文，但视频仍在滚动视口内。
      const target = event.target;
      if (document.hidden || (target instanceof Element && target.closest('[role="dialog"]'))) {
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
    <div
      className="@container-size relative -mx-1 min-h-0 flex-1 overflow-y-auto px-1 focus-visible:control-focus-inset"
      role="region"
      aria-label={article.pages[0]!.title}
      tabIndex={0}
      ref={scroll}
      data-scroll-restoration-id={scrollId}
    >
      <div className="mx-auto max-w-184 divide-y divide-dashed pb-2">
        {article.pages.map((part, index) => (
          <section
            key={part.id}
            ref={page === part.id ? section : null}
            data-current={(markTarget && article.pages.length > 1 && part.id === page) || undefined}
            className="flex min-w-0 flex-col gap-3 py-5 first:pt-0 last:pb-1 data-current:[&>p]:border-s-4 data-current:[&>p]:border-(--marker) data-current:[&>p]:ps-3"
          >
            {part.title !== article.pages[index - 1]?.title && (
              <h2 className="type-section wrap-anywhere">{part.title}</h2>
            )}
            {part.image && (
              <ResourceImage
                variant="illustration"
                image={part.image}
                alt={part.title}
                className="aspect-video w-full overflow-hidden rounded-xl"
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
            <Instructions body={part.body} />
            <RelatedActivities page={part.id} />
          </section>
        ))}
      </div>
    </div>
  );
}
