import type { GuideInput } from "@loomix/schema/life-guide";
import { ArrowLeftIcon, ChevronRightIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { DialogPopup, DialogTitle } from "@/ui/components/dialog";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import { useMediaQuery } from "@/ui/hooks/use-media-query";
import { cn } from "@/ui/lib/utils";
import type { LocalGuide } from "./guide-content";
import { instructionTopics, type GuideTarget } from "./guide-pages";
import { GuideTopicReader, type GuideTopic, type TopicPositions } from "./guide-topic-reader";
import { loadGuide } from "./life-guide/data";
import { duplicateTitleExcerpts } from "./life-guide/page-text";
import { useGuideInput } from "./life-guide/use-guide-input";
import styles from "./guide-topics.module.css";

type Topic = GuideTopic & { excerpt?: string; preview?: string | null };

function moveTopicFocus(event: KeyboardEvent<HTMLButtonElement>) {
  const item = event.currentTarget;
  const targets: Record<string, Element | null | undefined> = {
    ArrowUp: item.previousElementSibling,
    ArrowDown: item.nextElementSibling,
    Home: item.parentElement?.firstElementChild,
    End: item.parentElement?.lastElementChild,
  };
  const next = targets[event.key];
  if (next instanceof HTMLButtonElement) {
    event.preventDefault();
    next.focus();
  }
}

function TopicDirectory({
  heading,
  icon,
  topics,
  selected,
  compact,
  hidden,
  onSelect,
  children,
}: {
  heading: string;
  icon?: string;
  topics: Topic[];
  selected?: Topic["id"];
  compact: boolean;
  hidden: boolean;
  onSelect: (id: Topic["id"]) => void;
  children?: ReactNode;
}) {
  const active = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (compact && !hidden) active.current?.focus({ preventScroll: true });
  }, [compact, hidden]);

  return (
    <div className={styles.directory} hidden={hidden}>
      <DialogTitle className="mx-2 shrink-0">
        {icon && (
          <ResourceImage image={icon} alt="" variant="sticker" className="me-2 size-7 shrink-0" />
        )}
        {heading}
      </DialogTitle>
      <ScrollableMenu label={m.guide_topic()} activeValue={selected} className="overscroll-contain">
        <div className="flex flex-col">
          {topics.map((topic) => {
            const current = selected === topic.id;
            return (
              <button
                key={topic.id}
                ref={current ? active : null}
                type="button"
                aria-pressed={current}
                className={styles.item}
                onClick={() => onSelect(topic.id)}
                onKeyDown={moveTopicFocus}
              >
                <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
                  {topic.title}
                  {topic.excerpt && (
                    <span className="line-clamp-2 type-caption text-muted-foreground">
                      {topic.excerpt}
                    </span>
                  )}
                </span>
                {compact && topic.preview && (
                  <ResourceImage
                    image={topic.preview}
                    alt=""
                    variant="thumbnail"
                    className="aspect-video w-16 shrink-0 rounded-lg"
                  />
                )}
                <ChevronRightIcon className="size-4 shrink-0" aria-hidden />
              </button>
            );
          })}
        </div>
        {children}
      </ScrollableMenu>
    </div>
  );
}

export function GuideTopics({
  heading,
  local,
  pages,
}: {
  heading: string;
  local?: LocalGuide;
  pages: readonly GuideTarget[];
}) {
  const compact = useMediaQuery("(width < 48rem)");
  const guide = useResource(pages.length ? loadGuide : undefined);
  const [preferred, setPreferred] = useState<GuideInput>();
  const input = useGuideInput(preferred);
  const [selected, setSelected] = useState<Topic["id"]>();
  const [inDirectory, setInDirectory] = useState(compact);
  const back = useRef<HTMLButtonElement>(null);
  const [positions] = useState<TopicPositions>(() => new Map());
  const data = guide?.status === "ready" ? guide.value : undefined;
  const rules = data ? instructionTopics(pages, data, input) : [];
  const excerpts = duplicateTitleExcerpts(rules.map((rule) => rule.pages[0]!));
  const topics: Topic[] = rules.map((rule) => {
    const first = rule.pages[0]!;
    return {
      ...rule,
      title: first.title,
      preview: first.image ?? first.video?.poster,
      excerpt: excerpts.get(rule.id),
    };
  });
  if (local) topics.unshift({ ...local, id: "local" });
  const current = topics.find((topic) => topic.id === selected) ?? topics[0];
  // 原文加载期间也能直接阅读网站说明，加载完成后按实际命中的主题数决定布局。
  const topicCount = guide && !data ? pages.length + (local ? 1 : 0) : topics.length;
  const multiple = !!current && topicCount > 1;
  const category = data?.categories.find(({ id }) => pages.every((page) => page.categoryId === id));
  const showBack = compact && multiple && !inDirectory;
  const showReader = !multiple || !compact || !inDirectory;

  useLayoutEffect(() => {
    if (showBack) back.current?.focus({ preventScroll: true });
  }, [showBack]);

  function showDirectory() {
    setSelected(current?.id);
    setInDirectory(true);
  }

  let status;
  if (guide?.status === "error") {
    status = (
      <div className="flex flex-wrap items-center justify-between gap-2 self-start">
        <p role="status" className="type-body text-muted-foreground">
          {m.handbook_error()}
        </p>
        <Button size="sm" onClick={guide.retry}>
          {m.retry()}
        </Button>
      </div>
    );
  } else if (guide?.status === "loading" || !current) {
    status = (
      <p
        role="status"
        className="flex min-h-8 items-center self-start type-body text-muted-foreground"
      >
        {guide?.status === "loading" ? m.loading() : m.handbook_no_results()}
      </p>
    );
  }
  return (
    <DialogPopup
      side={compact ? "bottom" : undefined}
      className={cn(
        styles.popup,
        pages.length > 0 && styles.fixedHeight,
        topicCount > 1 && styles.multiple,
      )}
      onKeyDownCapture={(event) => {
        if (showBack && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          showDirectory();
        }
      }}
    >
      {multiple && (
        <TopicDirectory
          heading={heading}
          icon={category?.icon}
          topics={topics}
          selected={compact ? selected : current?.id}
          compact={compact}
          hidden={showBack}
          onSelect={(id) => {
            setSelected(id);
            setInDirectory(false);
          }}
        >
          {status}
        </TopicDirectory>
      )}
      {showReader && (
        <div className={styles.reader}>
          {showBack ? (
            <Button
              ref={back}
              className="-ms-2 h-auto min-h-8 max-w-[calc(100%-2rem)] self-start text-start wrap-anywhere whitespace-normal"
              onClick={showDirectory}
            >
              <ArrowLeftIcon aria-hidden />
              {m.back_to_directory()}
            </Button>
          ) : multiple ? (
            <h3 className="modal-title shrink-0">{current?.title}</h3>
          ) : (
            <DialogTitle className="shrink-0">{heading}</DialogTitle>
          )}
          {!multiple && status}
          {current && (
            <GuideTopicReader
              topic={current}
              hideTitle={multiple ? !compact : current.title === heading}
              input={input}
              onInput={setPreferred}
              positions={positions}
            />
          )}
        </div>
      )}
    </DialogPopup>
  );
}
