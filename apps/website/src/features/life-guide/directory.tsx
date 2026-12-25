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
import type { GuideResult, GuideSearch, resolveGuide } from "./search";

type DirectoryProps = {
  search: GuideSearch;
  model: ReturnType<typeof resolveGuide>;
  expanded: number | null;
  onExpand: (category: number | null) => void;
  onSelect: (entry: GuideResult) => void;
  onSearch: (query: string) => void;
};

function DirectorySearch({ search, onSearch }: DirectoryProps) {
  return (
    <SearchInput
      ariaLabel={m.filter_search_label({ label: m.nav_life_guide() })}
      placeholder={m.life_guide_search()}
      value={search.q}
      onValueChange={onSearch}
    />
  );
}

function DirectoryList({
  model,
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
  function entries(results: GuideResult[], label: string) {
    const showMatch = results === model.results;
    const current = !model.results || showMatch ? model.article : undefined;
    const list = (
      <div className={cn("flex min-w-0 flex-col gap-0.5", compact && "-mx-1")}>
        {results.map((entry) => {
          const { article, target, excerpt } = entry;
          const first = article.pages[0]!;
          const selected = article === current;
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
                {showMatch && (
                  <span className="line-clamp-2 type-caption text-muted-foreground">
                    {excerpt ??
                      (first.title === target.title ? article.category.name : target.title)}
                  </span>
                )}
              </span>
              {selected && <ChevronRightIcon className="size-4 shrink-0" aria-hidden />}
            </button>
          );
        })}
      </div>
    );
    if (compact) return list;
    return (
      <ScrollableMenu label={label} activeValue={current?.pages[0]?.id} className="-mx-1">
        {list}
      </ScrollableMenu>
    );
  }
  return (
    <>
      {/* 搜索时隐藏原目录，保留分类和篇目列表各自的滚动位置。 */}
      <Viewport {...viewportProps} ref={model.results ? null : sheetBody} hidden={!!model.results}>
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
      </Viewport>
      {model.results && (
        <Viewport {...viewportProps} ref={sheetBody}>
          {model.results.length ? (
            entries(model.results, m.filter_search_label({ label: m.nav_life_guide() }))
          ) : (
            <PageEmpty title={m.list_no_matches({ title: m.nav_life_guide() })} />
          )}
        </Viewport>
      )}
    </>
  );
}

export function GuideDirectory({ compact, ...props }: DirectoryProps & { compact?: boolean }) {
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

export function GuideDirectorySheet(props: DirectoryProps) {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const label = m.table_of_contents();
  useLayoutEffect(() => {
    setOpen(false);
  }, [props.model.page]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button size="sm" className="-ms-2 @3xl/page:hidden" />}>
        <ListIcon aria-hidden />
        {label}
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
          onSelect={(result) => {
            setOpen(false);
            props.onSelect(result);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
