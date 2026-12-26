import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { cn } from "@/ui/lib/utils";
import { GuideDirectory, GuideDirectorySheet } from "./directory";
import { GuideReader } from "./reader";
import { resolveGuide, type GuideResult, type GuideSearch } from "./search";

const coarsePointer = "(pointer: coarse)";
function subscribePointer(update: () => void) {
  const pointer = matchMedia(coarsePointer);
  pointer.addEventListener("change", update);
  return () => pointer.removeEventListener("change", update);
}

export function GuideLoading() {
  return (
    <PageFrame title={m.nav_life_guide()} loading mode="fill">
      <ToolWorkspaceLoading />
    </PageFrame>
  );
}

export function GuidePage({
  data,
  search,
  onChange,
}: {
  data: GuideView;
  search: GuideSearch;
  onChange: (next: GuideSearch, replace?: boolean) => void;
}) {
  const touch = useSyncExternalStore(
    subscribePointer,
    () => matchMedia(coarsePointer).matches,
    () => false,
  );
  const input = search.input ?? (touch ? "touch" : "keyboard");
  const [compact, setCompact] = useState<boolean>();
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<number | null>();
  const model = resolveGuide(data, search, input, { compact, bookmark });
  const { article, page, reading } = model;
  const workspace = useRef<HTMLDivElement>(null);
  const directory = useRef<HTMLElement>(null);
  const reader = useRef<HTMLElement>(null);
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
    else if (bookmark) {
      const current = directory.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: "nearest" });
    }
  }, [reading, compact, bookmark]);

  const directoryProps = {
    model,
    search,
    expanded: expanded === undefined ? (model.category?.id ?? null) : expanded,
    onExpand: setExpanded,
    onSearch: (q: string) => onChange({ ...search, q }, true),
    onSelect: (result: GuideResult) => {
      if (compact && !reading) setBookmark(result.target.id);
      onChange({ ...search, category: result.article.category.id, page: result.target.id });
    },
  };

  return (
    <PageFrame title={m.nav_life_guide()} mode="fill">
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
          {(!compact || !reading) && <GuideDirectory {...directoryProps} compact={compact} />}
        </nav>
        {article && page && (!compact || reading) && (
          <article
            ref={reader}
            tabIndex={-1}
            className={cn(
              "@container/reader min-h-0 min-w-0 flex-1 flex-col focus:outline-none @3xl/page:card-panel",
              reading ? "flex" : "hidden @3xl/page:flex",
            )}
          >
            <GuideReader
              key={String(reading)}
              article={article}
              page={page}
              input={input}
              onInput={(input) => onChange({ ...search, input }, true)}
            >
              {compact !== false && reading && <GuideDirectorySheet {...directoryProps} />}
            </GuideReader>
          </article>
        )}
      </div>
    </PageFrame>
  );
}
