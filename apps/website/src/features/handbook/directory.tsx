import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ChevronRightIcon, ListIcon } from "lucide-react";
import { SearchInput } from "@/features/name-search/search-input";
import { ResourceImage } from "@/features/resources/resource-image";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Button } from "@/ui/components/button";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { cn } from "@/ui/lib/utils";
import { duplicateTitleExcerpts } from "./life-guide/page-text";
import type { GuideResult, resolveGuide } from "./life-guide/search";
import { ActivityDirectory } from "./activities/directory";
import type { ActivityResult, ActivitySelection } from "./activities/model";
import type { HandbookSearch } from "./search";

type DirectoryProps = {
  search: HandbookSearch;
  activityResults: ActivityResult[] | null;
  selected?: ActivitySelection;
  onActivity: (result: ActivitySelection) => void;
  model: ReturnType<typeof resolveGuide>;
  expanded: number | null;
  onExpand: (category: number | null) => void;
  onSelect: (entry: GuideResult) => void;
  onSearch: (query: string) => void;
};

function DirectorySearch({ search, onSearch }: DirectoryProps) {
  return (
    <SearchInput
      ariaLabel={m.filter_search_label({ label: m.nav_handbook() })}
      placeholder={m.handbook_search()}
      value={search.q}
      onValueChange={onSearch}
    />
  );
}

function DirectoryList({
  model,
  search,
  selected,
  activityResults,
  onActivity,
  expanded,
  onExpand,
  onSelect,
  compact,
  sheetBody,
}: DirectoryProps & { compact: boolean; sheetBody?: RefObject<HTMLDivElement | null> }) {
  const Viewport = sheetBody ? SheetBody : "div";
  const viewportProps = sheetBody
    ? { tabIndex: -1 }
    : {
        className: cn(
          "-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2",
          compact ? "@3xl/page:hidden" : "hidden flex-col @3xl/page:flex",
        ),
      };
  const directoryId = sheetBody ? "sheet" : compact ? "mobile" : "desktop";
  function entries(results: GuideResult[], label: string) {
    const showMatch = results === model.results;
    const excerpts = duplicateTitleExcerpts(results.map(({ article }) => article.pages[0]!));
    const current = !selected && (!model.results || showMatch) ? model.article : undefined;
    const list = (
      <div className={cn("flex min-w-0 flex-col gap-0.5", compact && "-mx-1")}>
        {results.map((entry) => {
          const { article, target, excerpt } = entry;
          const first = article.pages[0]!;
          const selected = article === current;
          const caption =
            excerpt ??
            excerpts.get(first.id) ??
            (showMatch && (first.title === target.title ? article.category.name : target.title));
          return (
            <button
              key={first.id}
              type="button"
              onClick={() => onSelect(entry)}
              aria-pressed={selected}
              className="control-row flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-xl p-2 text-start focus-visible:control-focus-inset"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
                <span className="type-body">{first.title}</span>
                {caption && (
                  <span className="line-clamp-2 type-caption text-muted-foreground">{caption}</span>
                )}
              </span>
              {selected && <ChevronRightIcon className="size-4 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>
    );
    if (compact || showMatch) return list;
    return (
      <ScrollableMenu
        data-scroll-restoration-id={`handbook-articles-${results[0]?.article.category.id}`}
        label={label}
        activeValue={current?.pages[0]?.id}
        className="-mx-1"
      >
        {list}
      </ScrollableMenu>
    );
  }
  const activities = (
    <ActivityDirectory selected={selected} results={activityResults} onSelect={onActivity} />
  );
  return (
    <>
      {/* 搜索时隐藏原目录，保留分类和篇目列表各自的滚动位置。 */}
      <Viewport
        {...viewportProps}
        data-scroll-restoration-id={`handbook-${search.view}-${directoryId}`}
        ref={model.results ? null : sheetBody}
        hidden={!!model.results}
      >
        {search.view === "activities" ? (
          activities
        ) : (
          <Accordion
            value={expanded === null ? [] : [expanded]}
            className="min-h-0"
            onValueChange={([category]: number[]) => onExpand(category ?? null)}
          >
            {model.groups.map(({ category, results }) => (
              <AccordionItem
                key={category.id}
                value={category.id}
                className={cn(
                  "flex shrink-0 flex-col",
                  !compact && "data-open:min-h-36 data-open:shrink",
                )}
              >
                <AccordionTrigger>
                  <ResourceImage
                    image={category.icon}
                    alt=""
                    variant="sticker"
                    className="size-7 shrink-0"
                  />
                  <AccordionTitle>{category.name}</AccordionTitle>
                  <FilterCount count={results.length} />
                </AccordionTrigger>
                <AccordionContent contained={!compact}>
                  {entries(results, category.name)}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </Viewport>
      {model.results && (
        <Viewport
          {...viewportProps}
          data-scroll-restoration-id={`handbook-results-${directoryId}`}
          ref={sheetBody}
        >
          {!!activityResults?.length && (
            <section className="grid gap-1 pb-3">
              <h2 className="flex items-center gap-2 px-2 py-1 type-name">
                {m.handbook_activities()} <FilterCount count={activityResults.length} />
              </h2>
              {activities}
            </section>
          )}
          {!!model.results.length && (
            <section className="grid gap-1 not-first:border-t not-first:border-dashed not-first:pt-3">
              <h2 className="flex items-center gap-2 px-2 py-1 type-name">
                {m.nav_life_guide()} <FilterCount count={model.results.length} />
              </h2>
              {entries(model.results, m.nav_life_guide())}
            </section>
          )}
          {!activityResults?.length && !model.results.length && (
            <PageEmpty title={m.handbook_no_results()} />
          )}
        </Viewport>
      )}
    </>
  );
}

export function HandbookDirectory({ compact, ...props }: DirectoryProps & { compact?: boolean }) {
  // 预渲染时还没有容器宽度。先由 CSS 选中对应的目录，接管后只保留当前布局。
  return (
    <>
      <DirectorySearch {...props} />
      {compact !== true && <DirectoryList {...props} compact={false} />}
      {compact !== false && (
        <DirectoryList
          {...props}
          compact
          expanded={compact === undefined ? props.search.category : props.expanded}
        />
      )}
    </>
  );
}

export function HandbookDirectorySheet(props: DirectoryProps) {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const label = m.table_of_contents();
  useLayoutEffect(() => {
    setOpen(false);
  }, [props.search.view, props.search.page, props.search.activity]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="sm" className="-ms-2 @3xl/page:hidden" />}>
        <ListIcon aria-hidden />
        <span className="@max-sm/reader:sr-only">{label}</span>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="h-[90dvh]"
        initialFocus={() => {
          const current = body.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
          current?.scrollIntoView({ block: "nearest" });
          return current ?? body.current;
        }}
      >
        <SheetHeader>
          <SheetTitle>{label}</SheetTitle>
          <div className="mt-2">
            <DirectorySearch {...props} />
          </div>
        </SheetHeader>
        <DirectoryList
          {...props}
          compact
          sheetBody={body}
          onActivity={(result) => {
            setOpen(false);
            props.onActivity(result);
          }}
          onSelect={(result) => {
            setOpen(false);
            props.onSelect(result);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
