import { useLayoutEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import type { GuideView, ActivitiesView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { TabsContent } from "@/ui/components/tabs";
import { cn } from "@/ui/lib/utils";
import { HandbookDirectory, HandbookDirectorySheet } from "./directory";
import { useGuideInput } from "./life-guide/use-guide-input";
import { GuideReader } from "./life-guide/reader";
import { resolveGuide, type GuideResult } from "./life-guide/search";
import { ActivityReader, locateActivity } from "./activities/reader";
import { findActivities, type ActivityResult, type ActivitySelection } from "./activities/model";
import { handbookSearchSchema, type HandbookSearch } from "./search";

function handbookTabs() {
  return [
    { value: "activities" as const, label: m.handbook_activities() },
    { value: "guide" as const, label: m.game_guide() },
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

type HandbookProps = {
  activities: ActivitiesView;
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
      drop: search.drop ?? undefined,
      anchor: hash || undefined,
    };
  if (compact) return;
  return results ? results[0] : { activity: "mining" };
}

export function HandbookPage({ guide, activities, search, onChange }: HandbookProps) {
  const views = useRef<
    Partial<Record<HandbookSearch["view"], { search: HandbookSearch; hash: string }>>
  >({});
  const [offsets] = useState(() => new Map<string, number>());
  const [expandedRows, setExpandedRows] = useReadingState("expandedRows", {}, "handbook");
  const hash = useAnchorHash();
  useLayoutEffect(() => {
    views.current[search.view] = { search, hash };
  }, [search, hash]);
  const isGuide = search.view === "guide";
  const input = useGuideInput(search.input);
  const [compact, setCompact] = useState<boolean>();
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<number | null>();
  const model = isGuide ? resolveGuide(guide, search, input, { compact, bookmark }) : undefined;
  const activityResults = !isGuide && search.q.trim() ? findActivities(activities, search.q) : null;
  const selected = isGuide ? undefined : currentActivity(search, activityResults, hash, compact);
  const reading = model?.reading ?? !!search.activity;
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
    selected,
    activityResults,
    search,
    expanded: expanded === undefined ? (model?.category?.id ?? null) : expanded,
    onExpand: setExpanded,
    onSearch: (q: string) => {
      // 窄屏在目录抽屉中搜索，关闭抽屉后仍能回到原来的阅读位置。
      const next =
        compact || !q.trim()
          ? { ...search, q }
          : handbookSearchSchema.parse({ view: search.view, input: search.input, q });
      onChange(next, { replace: true, hash: next.activity ? hash : undefined });
    },
    onActivity: ({ activity, drop, anchor }: ActivitySelection) => {
      if (anchor && anchor === hash && activity === search.activity && activityScroll.current) {
        locateActivity(activityScroll.current, anchor);
        return;
      }
      onChange(handbookSearchSchema.parse({ q: search.q, activity, drop }), { hash: anchor });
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
        onViewChange={(view) => {
          const saved = views.current[view];
          onChange(saved?.search ?? handbookSearchSchema.parse({ view }), { hash: saved?.hash });
        }}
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
            {(!compact || reading) && (model?.article || selected) && (
              <article
                ref={reader}
                tabIndex={-1}
                className={cn(
                  "@container/reader min-h-0 min-w-0 flex-1 flex-col focus:outline-none @3xl/page:card-panel",
                  reading ? "flex" : "hidden @3xl/page:flex",
                )}
              >
                {model?.article && model.page && (
                  <GuideReader
                    key={String(reading)}
                    article={model.article}
                    offsets={offsets}
                    page={model.page}
                    input={model.input}
                    markTarget={!!search.page || !!model.results}
                    onInput={(input) =>
                      onChange(handbookSearchSchema.parse({ ...search, input, page: model.page }), {
                        replace: true,
                      })
                    }
                  >
                    {sheet}
                  </GuideReader>
                )}
                {selected && (
                  <ActivityReader
                    scroll={activityScroll}
                    selected={selected}
                    guide={guide}
                    input={input}
                    activities={activities}
                    offsets={offsets}
                    expansion={{
                      rows: expandedRows,
                      onChange: (key, open) =>
                        setExpandedRows((prev) => ({ ...prev, [key]: open })),
                    }}
                    onSelect={(selection) => onChange(handbookSearchSchema.parse(selection))}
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
