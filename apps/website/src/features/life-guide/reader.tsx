import { useLayoutEffect, useRef, useState } from "react";
import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView } from "@loomix/schema/website-resources";
import { ArrowLeftIcon, KeyboardIcon, SmartphoneIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Kbd } from "@/ui/components/kbd";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { cn } from "@/ui/lib/utils";
import { m } from "@/paraglide/messages.js";
import type { Article, GuideSection } from "./search";
import { keyLabel } from "./keys";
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
  videos,
  input,
  onInput,
  onBack,
}: {
  article: Article;
  page: number;
  videos: GuideView["videos"];
  input: GuideInput;
  onInput: (input: GuideInput) => void;
  onBack: () => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState<number>();
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (viewport) viewport.scrollTop = section.current?.offsetTop ?? 0;
    setPlaying(undefined);
  }, [page, input]);
  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport || playing === undefined) return;
    const observer = new ResizeObserver(() => {
      if (!viewport.offsetWidth) setPlaying(undefined);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [playing]);
  return (
    <>
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <Button size="sm" className="@3xl/page:hidden" onClick={onBack}>
          <ArrowLeftIcon aria-hidden />
          {m.life_guide_back()}
        </Button>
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
      <div
        className="relative -mx-1 min-h-0 flex-1 overflow-y-auto px-1 focus-visible:control-focus-inset"
        role="region"
        aria-label={article.pages[0]!.title}
        tabIndex={0}
        ref={scroll}
      >
        <div className="mx-auto max-w-184 divide-y divide-dashed pb-2">
          {article.pages.map((part, index) => {
            const video = part.videoId ? videos.find(({ id }) => id === part.videoId) : null;
            return (
              <section
                key={part.id}
                ref={page === part.id ? section : null}
                className="flex min-w-0 flex-col gap-3 py-5 first:pt-0 last:pb-1"
              >
                {part.title !== article.pages[index - 1]?.title && (
                  <h2 className="type-section wrap-anywhere">
                    <span className={cn(page === part.id && index > 0 && "journal-marker")}>
                      {part.title}
                    </span>
                  </h2>
                )}
                {part.image && (
                  <ResourceImage
                    variant="illustration"
                    image={part.image}
                    alt={part.title}
                    className="aspect-video w-full overflow-hidden rounded-xl"
                  />
                )}
                {video && (
                  <GuideVideo
                    key={input + video.id}
                    video={video}
                    title={part.title}
                    active={playing === part.id}
                    onActivate={() => setPlaying(part.id)}
                  />
                )}
                <Instructions body={part.body} />
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
