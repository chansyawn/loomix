import { useLayoutEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { TabsContent } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";
import { HandbookDirectory, HandbookDirectorySheet } from "./directory";
import { useGuideInput } from "./life-guide/use-guide-input";
import { GuideReader } from "./life-guide/reader";
import { resolveGuide, type GuideResult } from "./life-guide/search";
import { ActivityReader, locateActivity } from "./activities/reader";
import {
  findActivities,
  type ActivitiesData,
  type ActivityResult,
  type ActivitySelection,
} from "./activities/model";
import { handbookSearchSchema, type HandbookSearch } from "./search";

function handbookTabs() {
  return [
    { value: "activities" as const, label: m.handbook_activities() },
    { value: "guide" as const, label: m.nav_life_guide() },
  ];
}

export function HandbookLoading() {
  const { view } = handbookSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  return (
    <PageFrame title={m.nav_handbook()} loading mode="fill">
      <PageTabs label={m.nav_handbook()} tabs={handbookTabs()} loading view={view}>
        <TabsContent value={view} className="min-h-0">
          <ToolWorkspaceLoading />
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}

type HandbookProps = ActivitiesData & {
  guide: GuideView;
  search: HandbookSearch;
  onChange: (next: HandbookSearch, options?: { replace?: boolean; hash?: string }) => void;
};

function currentActivity(
  search: HandbookSearch,
  results: ActivityResult[] | null,
  hash: string,
  compact = false,
): ActivitySelection | undefined {
  if (search.activity)
    return {
      activity: search.activity,
      tree: search.tree ?? undefined,
      anchor: hash || undefined,
    };
  if (compact) return;
  return results ? results[0] : { activity: "mining" };
}

export function HandbookPage({ guide, gathering, hangouts, search, onChange }: HandbookProps) {
  const input = useGuideInput(search.input);
  const [compact, setCompact] = useState<boolean>();
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<number | null>();
  const model = resolveGuide(guide, search, input, { compact, bookmark });
  const { article, page } = model;
  const activityResults = search.q.trim()
    ? findActivities({ gathering, hangouts }, search.q)
    : null;
  const hash = useAnchorHash();
  const selected = currentActivity(search, activityResults, hash, compact);
  // 桌面搜索优先预览当前页签的结果。只有另一页签命中时也能直接阅读，点选后再切换页签。
  const reading = search.view === "guide" ? model.reading : !!search.activity;
  const isGuide =
    !compact && activityResults && !reading
      ? !!article && (search.view === "guide" || !selected)
      : search.view === "guide";
  const workspace = useRef<HTMLDivElement>(null);
  const directory = useRef<HTMLElement>(null);
  const reader = useRef<HTMLElement>(null);
  const activityScroll = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = workspace.current;
    if (!element) return;
    const measure = () => setCompact(getComputedStyle(element).display === "flex");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    setExpanded(undefined);
  }, [search.page, search.category]);
  useLayoutEffect(() => {
    if (!compact) return;
    if (reading) reader.current?.focus({ preventScroll: true });
    else if (bookmark && isGuide) {
      const current = directory.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: "nearest" });
    }
  }, [reading, compact, bookmark, isGuide]);

  const directoryProps = {
    model,
    selected: isGuide ? undefined : selected,
    activityResults,
    search,
    expanded: expanded === undefined ? (model.category?.id ?? null) : expanded,
    onExpand: setExpanded,
    onSearch: (q: string) => {
      // 窄屏在目录抽屉中搜索，关闭抽屉后仍能回到原来的阅读位置。
      const next =
        compact || !q.trim()
          ? { ...search, q }
          : handbookSearchSchema.parse({ view: search.view, input: search.input, q });
      onChange(next, { replace: true, hash: next.activity ? hash : undefined });
    },
    onActivity: ({ activity, tree, anchor }: ActivitySelection) => {
      if (anchor && anchor === hash && activity === search.activity && activityScroll.current) {
        locateActivity(activityScroll.current, anchor);
        return;
      }
      onChange(handbookSearchSchema.parse({ q: search.q, activity, tree }), { hash: anchor });
    },
    onSelect: (result: GuideResult) => {
      if (compact) setBookmark(result.target.id);
      onChange(
        handbookSearchSchema.parse({
          q: search.q,
          view: "guide",
          category: result.article.category.id,
          page: result.target.id,
          input: result.input ?? search.input,
        }),
      );
    },
  };
  const sheet = compact !== false && reading && <HandbookDirectorySheet {...directoryProps} />;

  return (
    <PageFrame title={m.nav_handbook()} mode="fill">
      <PageTabs
        label={m.nav_handbook()}
        view={search.view}
        tabs={handbookTabs()}
        onViewChange={(view) => onChange(handbookSearchSchema.parse({ view, q: search.q }))}
      >
        <TabsContent value={search.view} className="flex min-h-0 flex-col">
          <div
            ref={workspace}
            className="flex min-h-0 flex-1 flex-col gap-5 pb-4 @3xl/page:grid @3xl/page:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)] @3xl/page:grid-rows-1"
          >
            <nav
              ref={directory}
              aria-label={m.table_of_contents()}
              className={cn(
                "flex min-h-0 min-w-0 flex-1 flex-col gap-3",
                reading && "hidden @3xl/page:flex",
              )}
            >
              {(!compact || !reading) && (
                <HandbookDirectory {...directoryProps} compact={compact} />
              )}
            </nav>
            {(!compact || reading) && (isGuide ? article && page : selected) && (
              <article
                ref={reader}
                tabIndex={-1}
                className={cn(
                  "@container/reader min-h-0 min-w-0 flex-1 flex-col focus:outline-none @3xl/page:card-panel",
                  reading ? "flex" : "hidden @3xl/page:flex",
                )}
              >
                {isGuide && article && page && (
                  <GuideReader
                    key={String(reading)}
                    article={article}
                    page={page}
                    input={model.input}
                    markTarget={!!search.page || !!model.results}
                    onInput={(input) =>
                      onChange(
                        handbookSearchSchema.parse({ ...search, view: "guide", input, page }),
                        { replace: true },
                      )
                    }
                  >
                    {sheet}
                  </GuideReader>
                )}
                {!isGuide && selected && (
                  <ActivityReader
                    scroll={activityScroll}
                    selected={selected}
                    guide={guide}
                    input={input}
                    gathering={gathering}
                    hangouts={hangouts}
                    onSelect={directoryProps.onActivity}
                  >
                    {sheet}
                  </ActivityReader>
                )}
              </article>
            )}
          </div>
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}
