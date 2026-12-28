import type { ActivitiesView, GuideView } from "@loomix/schema/website-resources";
import { useElementScrollRestoration } from "@tanstack/react-router";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { SearchInput } from "@/features/name-search/search-input";
import { m } from "@/paraglide/messages.js";
import { Accordion } from "@/ui/components/accordion";
import { useScrollEdges } from "@/ui/hooks/use-scroll-edges";
import { ActivityDirectory } from "./activities/directory";
import type { ActivityResult, ActivitySelection } from "./activities/model";
import { DirectoryGroup, DirectoryItem, DirectoryItems } from "./directory-items";
import { duplicateTitleExcerpts } from "./life-guide/page-text";
import type { GuideResult, resolveGuide } from "./life-guide/search";
import type { HandbookSearch } from "./search";
import styles from "./handbook.module.css";

type DirectoryProps = {
  search: HandbookSearch;
  activities: ActivitiesView;
  categories: GuideView["categories"];
  activityResults: ActivityResult[] | null;
  selected?: ActivitySelection;
  onActivity: (result: ActivitySelection) => void;
  model?: ReturnType<typeof resolveGuide>;
  expanded: number | null;
  onExpand: (category: number | null) => void;
  onSelect: (entry: GuideResult) => void;
  onSearch: (query: string) => void;
  compact: boolean;
  offsets: Map<string, number>;
};

function directoryArea(viewport: HTMLDivElement) {
  return {
    axis: "y" as const,
    viewport,
    observe: [viewport.firstElementChild!],
    measure: () => viewport.scrollHeight - viewport.clientHeight,
  };
}

function reveal(viewport: HTMLElement, item: HTMLElement, context = false) {
  const bounds = viewport.getBoundingClientRect();
  const row = item.getBoundingClientRect();
  const heading = item
    .closest('[data-slot="accordion-item"]')
    ?.querySelector("[data-directory-heading]");
  const pinned =
    heading && !heading.contains(item) && getComputedStyle(heading).position === "sticky";
  const top = bounds.top + (pinned ? heading.clientHeight : 0);
  if (row.top >= top && row.bottom <= bounds.bottom) return;
  if (context) {
    viewport.scrollTop += row.top - top - Math.max(0, (bounds.bottom - top - row.height) / 3);
  } else {
    viewport.scrollTop += row.top < top ? row.top - top : row.bottom - bounds.bottom;
  }
}

function GuideEntries({
  entries,
  selected,
  searching,
  compact,
  onSelect,
}: Pick<DirectoryProps, "compact" | "onSelect"> & {
  entries: GuideResult[];
  selected?: number;
  searching?: boolean;
}) {
  const excerpts = duplicateTitleExcerpts(entries.map(({ article }) => article.pages[0]!));
  return entries.map((entry) => {
    const { article, target, excerpt } = entry;
    const first = article.pages[0]!;
    const source = first.title === target.title ? article.category.name : target.title;
    return (
      <DirectoryItem
        key={first.id}
        title={first.title}
        caption={excerpt ?? excerpts.get(first.id) ?? (searching ? source : undefined)}
        selected={selected === first.id}
        compact={compact}
        onSelect={() => onSelect(entry)}
      />
    );
  });
}

export function HandbookDirectory({
  search,
  activities,
  categories,
  model,
  activityResults,
  selected,
  compact,
  expanded,
  offsets,
  onExpand,
  onSearch,
  onSelect,
  onActivity,
}: DirectoryProps) {
  const menu = useRef<HTMLDivElement>(null);
  const results = model?.results ?? activityResults;
  const label = search.view === "guide" ? m.game_guide() : m.handbook_activities();
  const group = model && expanded !== null ? expanded : "directory";
  const scrollId = `handbook-${search.view}-${results ? "results" : group}`;
  const restored = useElementScrollRestoration({ id: scrollId });
  const savedOffset = useEffectEvent(() => restored?.scrollY);
  const article = model?.article?.pages[0]?.id;
  useScrollEdges(menu, directoryArea);
  useLayoutEffect(() => {
    const viewport = menu.current;
    if (!viewport) return;
    const offset = savedOffset() ?? offsets.get(scrollId);
    // 折叠面板卸载后再测量，避免把上一组的高度计入新组位置。
    const frame = requestAnimationFrame(() => {
      const open = viewport.querySelector('[data-slot="accordion-item"][data-open]');
      if (offset === undefined && open) {
        const top = open.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
        viewport.scrollTop = Math.max(0, viewport.scrollTop + top - viewport.clientHeight / 2);
      } else {
        viewport.scrollTop = offset ?? 0;
      }
      const item = viewport.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (item) reveal(viewport, item, true);
    });
    return () => cancelAnimationFrame(frame);
  }, [article, selected?.activity, selected?.anchor, selected?.drop, scrollId, compact, offsets]);

  return (
    <nav aria-label={m.table_of_contents()} className={styles.directory}>
      <SearchInput
        ariaLabel={m.filter_search_label({ label })}
        placeholder={m.filter_search_label({ label })}
        value={search.q}
        onValueChange={onSearch}
      />
      <div
        ref={menu}
        data-scroll-restoration-id={scrollId}
        className="-mx-1 min-h-0 overflow-x-hidden overflow-y-auto px-1 [overflow-anchor:none] data-scroll-down:overscroll-y-contain data-scroll-up:overscroll-y-contain"
        onScroll={({ currentTarget }) => offsets.set(scrollId, currentTarget.scrollTop)}
        onFocus={({ currentTarget, target }) => {
          if (target.matches("button:focus-visible")) reveal(currentTarget, target);
        }}
      >
        <div>
          {results?.length === 0 ? (
            <p role="status" className="p-2 type-body text-muted-foreground">
              {m.handbook_no_results()}
            </p>
          ) : !model ? (
            <ActivityDirectory
              activities={activities}
              categories={categories}
              selected={selected}
              results={activityResults}
              compact={compact}
              onSelect={onActivity}
            />
          ) : model.results ? (
            <DirectoryItems>
              <GuideEntries
                entries={model.results}
                selected={article}
                compact={compact}
                onSelect={onSelect}
                searching
              />
            </DirectoryItems>
          ) : (
            <Accordion
              value={expanded === null ? [] : [expanded]}
              onValueChange={([category]: number[]) => onExpand(category ?? null)}
            >
              {model.groups.map(({ category, results }) => (
                <DirectoryGroup
                  key={category.id}
                  title={category.name}
                  icon={category.icon}
                  category={{ id: category.id, count: results.length }}
                >
                  <GuideEntries
                    entries={results}
                    selected={article}
                    compact={compact}
                    onSelect={onSelect}
                  />
                </DirectoryGroup>
              ))}
            </Accordion>
          )}
        </div>
      </div>
    </nav>
  );
}
