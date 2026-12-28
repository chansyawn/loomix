import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import type { GuideView, ActivitiesView } from "@loomix/schema/website-resources";
import { ArrowLeftIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { TabsContent } from "@/ui/components/tabs";
import { HandbookDirectory } from "./directory";
import { useGuideInput } from "./life-guide/use-guide-input";
import { GuideInputSwitch, GuideSections } from "./life-guide/reader";
import { resolveGuide, type GuideResult } from "./life-guide/search";
import { ActivityReader } from "./activities/reader";
import {
  activityLabels,
  activityTool,
  findActivities,
  type ActivitySelection,
} from "./activities/model";
import { handbookSearchSchema, type HandbookSearch } from "./search";
import { locateActivity, useHandbookLayout, useHandbookScroll } from "./use-handbook-scroll";
import styles from "./handbook.module.css";

function handbookTabs() {
  return [
    { value: "activities" as const, label: m.handbook_activities() },
    { value: "guide" as const, label: m.game_guide() },
  ];
}

export function HandbookLoading() {
  const search = handbookSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  return (
    <PageFrame title={m.nav_handbook()} loading>
      <PageTabs label={m.nav_handbook()} tabs={handbookTabs()} loading view={search.view}>
        <TabsContent value={search.view}>
          <div
            className={styles.workspace}
            data-handbook-reading={!!(search.activity || search.page)}
          >
            <div className={styles.directory}>
              <Skeleton className="h-8 w-full shrink-0" />
              <div className="grid gap-2 overflow-hidden">
                {Array.from({ length: 7 }, (_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            </div>
            <div className={styles.reader}>
              <div className={styles.heading}>
                <Skeleton className="h-8 w-2/5" />
              </div>
              <Skeleton className="aspect-video w-full" />
            </div>
          </div>
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}

type HandbookProps = {
  activities: ActivitiesView;
  guide: GuideView;
  search: HandbookSearch;
  onChange: (next: HandbookSearch, options?: { replace?: boolean; hash?: string }) => void;
};

function currentActivity(
  search: HandbookSearch,
  results: ActivitySelection[] | null,
  hash: string,
  compact = false,
): ActivitySelection | undefined {
  if (search.activity)
    return {
      activity: search.activity,
      drop: search.drop ?? undefined,
      anchor: hash || undefined,
    };
  if (compact) return;
  return results ? results[0] : { activity: "mining" };
}

function ReaderHeading({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = heading.current;
    const reader = element?.parentElement;
    if (!element || !reader) return;
    const measure = () => reader.style.setProperty("--reader-heading", `${element.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <header ref={heading} className={styles.heading}>
      {children}
    </header>
  );
}

export function HandbookPage({ guide, activities, search, onChange }: HandbookProps) {
  const [offsets] = useState(() => new Map<string, number>());
  const [expandedRows, setExpandedRows] = useReadingState("expandedRows", {}, "handbook");
  const hash = useAnchorHash();
  const isGuide = search.view === "guide";
  const input = useGuideInput(search.input);
  const { workspace, compact } = useHandbookLayout();
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [lastActivity, setLastActivity] = useState<ActivitySelection>();
  const [expanded, setExpanded] = useState<number | null>();
  const model = isGuide ? resolveGuide(guide, search, input, { compact, bookmark }) : undefined;
  const activityResults = !isGuide && search.q.trim() ? findActivities(activities, search.q) : null;
  const selected = isGuide ? undefined : currentActivity(search, activityResults, hash, compact);
  const reading = model?.reading ?? !!search.activity;
  const { reader, restore } = useHandbookScroll({
    workspace,
    compact,
    search,
    hash,
    reading,
    anchor: selected?.anchor,
    target: model?.page ?? selected?.activity,
  });
  const title = selected ? activityLabels[selected.activity]() : model?.article?.pages[0]?.title;
  const tool = selected && activityTool(selected.activity);

  useLayoutEffect(() => {
    if (search.page) setExpanded(undefined);
  }, [search.page]);
  useLayoutEffect(() => {
    if (!compact) return;
    if (reading) reader.current?.focus({ preventScroll: true });
    else if (isGuide ? bookmark : lastActivity) {
      const current = workspace.current?.querySelector<HTMLButtonElement>(
        'nav [aria-pressed="true"]',
      );
      current?.focus({ preventScroll: true });
    }
  }, [reading, compact, bookmark, lastActivity, isGuide, reader, workspace]);

  function updateSearch(q: string) {
    if (!compact && q.trim()) {
      const next = handbookSearchSchema.parse({ view: search.view, input: search.input, q });
      onChange(next, { replace: true });
      return;
    }
    // 清除临时预览时回到搜索前的正文。主动选中过结果则保留当前阅读位置。
    const saved =
      !compact && search.q.trim()
        ? restore(search.view, reading ? "current" : "directory")
        : undefined;
    const next = { ...(saved?.search ?? search), q };
    onChange(next, { replace: true, hash: next.activity ? (saved?.hash ?? hash) : undefined });
  }

  function selectActivity({ activity, drop, anchor }: ActivitySelection) {
    if (anchor && anchor === hash && activity === search.activity && reader.current) {
      locateActivity(reader.current, anchor);
      return;
    }
    if (compact) setLastActivity({ activity, drop, anchor });
    onChange(handbookSearchSchema.parse({ q: search.q, activity, drop }), { hash: anchor });
  }

  function selectGuide({ article, target, input }: GuideResult) {
    if (compact) setBookmark(target.id);
    onChange(
      handbookSearchSchema.parse({
        q: search.q,
        view: "guide",
        category: article.category.id,
        page: target.id,
        input: input ?? search.input,
      }),
    );
  }

  function backToDirectory() {
    if (model?.article) setBookmark(model.article.pages[0]!.id);
    if (selected) setLastActivity(selected);
    onChange(
      handbookSearchSchema.parse({
        view: search.view,
        q: search.q,
        category: model?.category?.id,
        input: search.input,
      }),
    );
  }

  return (
    <PageFrame title={m.nav_handbook()}>
      <PageTabs
        label={m.nav_handbook()}
        view={search.view}
        tabs={handbookTabs()}
        onViewChange={(view) => {
          const saved = restore(view, "current");
          onChange(saved?.search ?? handbookSearchSchema.parse({ view }), { hash: saved?.hash });
        }}
      >
        <TabsContent value={search.view}>
          <div ref={workspace} className={styles.workspace} data-handbook-reading={reading}>
            {(!compact || !reading) && (
              <HandbookDirectory
                search={search}
                activities={activities}
                categories={guide.categories}
                activityResults={activityResults}
                selected={selected ?? (compact ? lastActivity : undefined)}
                model={model}
                compact={!!compact}
                offsets={offsets}
                expanded={expanded === undefined ? (model?.category?.id ?? null) : expanded}
                onExpand={setExpanded}
                onSearch={updateSearch}
                onActivity={selectActivity}
                onSelect={selectGuide}
              />
            )}
            {(!compact || reading) && title && (
              <article ref={reader} className={styles.reader} aria-label={title} tabIndex={-1}>
                <ReaderHeading>
                  <Button
                    className="-ms-2 @4xl/page:hidden"
                    aria-label={m.back_to_directory()}
                    onClick={backToDirectory}
                  >
                    <ArrowLeftIcon aria-hidden />
                    <span className="@max-lg/reader:sr-only">{m.table_of_contents()}</span>
                  </Button>
                  <h2 className="min-h-8 min-w-[min(8rem,100%)] flex-1 content-center type-section">
                    {title}
                  </h2>
                  {tool && (
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="type-caption text-muted-foreground @max-lg/reader:sr-only">
                        {m.handbook_tool()}
                      </span>
                      <span className="type-name">{tool}</span>
                    </div>
                  )}
                  {model?.article?.switchable && (
                    <GuideInputSwitch
                      input={model.input}
                      onInput={(input) =>
                        onChange(
                          handbookSearchSchema.parse({ ...search, input, page: model.page }),
                          { replace: true },
                        )
                      }
                    />
                  )}
                </ReaderHeading>
                {model?.article && model.page && (
                  <GuideSections
                    key={`${model.page}/${model.input}`}
                    pages={model.article.pages}
                    target={model.page}
                    markTarget={!!model.results || model.page !== model.article.pages[0]?.id}
                    hideTitle
                  />
                )}
                {selected && (
                  <ActivityReader
                    selected={selected}
                    guide={guide}
                    input={input}
                    activities={activities}
                    expansion={{
                      rows: expandedRows,
                      onChange: (key, open) =>
                        setExpandedRows((prev) => ({ ...prev, [key]: open })),
                    }}
                    onSelect={(selection) => onChange(handbookSearchSchema.parse(selection))}
                  />
                )}
              </article>
            )}
          </div>
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}
