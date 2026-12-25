import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { GuideView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { cn } from "@/ui/lib/utils";
import { GuideDirectory } from "./directory";
import { GuideReader } from "./reader";
import { resolveGuide, type GuideSearch } from "./search";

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
  const [bookmark, setBookmark] = useState<number | null>(null);
  const model = resolveGuide(data, search, input, bookmark);
  const { article, page, reading } = model;
  const directory = useRef<HTMLElement>(null);
  const reader = useRef<HTMLElement>(null);
  const selected = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (reading) {
      if (directory.current && getComputedStyle(directory.current).visibility === "hidden")
        reader.current?.focus({ preventScroll: true });
    } else if (selected.current) {
      if (reader.current?.offsetWidth === 0) selected.current.focus({ preventScroll: true });
      selected.current = null;
    }
  }, [reading]);
  return (
    <PageFrame title={m.nav_life_guide()} mode="fill">
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1 gap-5 pb-4 @3xl/page:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
        <nav
          ref={directory}
          aria-label={m.page_navigation()}
          className={cn(
            "col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col gap-3",
            reading && "invisible @3xl/page:visible",
          )}
        >
          <GuideDirectory
            search={search}
            model={model}
            onChange={(next, replace) => {
              setBookmark(null);
              onChange(next, replace);
            }}
            onSelect={(result, button) => {
              if (!reader.current?.offsetWidth) {
                selected.current = button;
                setBookmark(result.target.id);
              }
              onChange({ ...search, category: result.article.category.id, page: result.target.id });
            }}
          />
        </nav>
        {article && page && (
          <article
            ref={reader}
            tabIndex={-1}
            className={cn(
              "@container/reader col-start-1 row-start-1 min-h-0 min-w-0 flex-col focus:outline-none @3xl/page:col-start-2 @3xl/page:card-panel",
              reading ? "flex" : "hidden @3xl/page:flex",
            )}
          >
            <GuideReader
              key={`${article.pages[0]!.id}/${reading}`}
              article={article}
              page={page}
              videos={data.videos}
              input={input}
              onInput={(input) => onChange({ ...search, input }, true)}
              onBack={() =>
                onChange({ ...search, category: article.category.id, page: null }, true)
              }
            />
          </article>
        )}
      </div>
    </PageFrame>
  );
}
