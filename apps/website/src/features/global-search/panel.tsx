import { m } from "@/paraglide/messages.js";
import { useState, type RefObject } from "react";
import { useRouter } from "@tanstack/react-router";
import { pageLocation } from "@/features/site-shell/page-location";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/ui/components/command";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { SearchThumbnail } from "./thumbnail";
import { useResource } from "@/features/resources/use-resource";
import { loadSearchImages, loadSearchRows, loadSeasonRows, searchImage } from "./data";
import { searchLocation } from "./location";
import { findResults, scopes, scopeLabels, type Scope, type SearchTarget } from "./search";

const pageSize = 20;
const preloadRows = 5;

export function SearchPanel({
  keyword,
  input,
  close,
}: {
  keyword: string;
  input: RefObject<HTMLInputElement | null>;
  close: () => void;
}) {
  const router = useRouter();
  const [scope, setScope] = useState<Scope>("all");
  const data = useResource(loadSearchRows);
  const seasons = useResource(loadSeasonRows);
  const images = useResource(loadSearchImages);
  const entries = data?.status === "ready" ? data.value : [];
  const includeSeasons = scope === "seasons" || (scope === "all" && !!keyword.trim());
  const candidates =
    includeSeasons && seasons?.status === "ready" ? [...entries, ...seasons.value] : entries;
  const rows = findResults(candidates, keyword, scope);
  const waitingForSeasons = scope === "seasons" || (includeSeasons && !rows.length);
  const pending = data?.status === "ready" && waitingForSeasons ? seasons : data;
  function select(target: SearchTarget) {
    const location = searchLocation(target, pageLocation(router.state));
    close();
    void router.navigate(location);
  }
  return (
    <Tabs
      className="min-h-0 min-w-0"
      value={scope}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" &&
          event.target instanceof Element &&
          event.target.closest('[data-slot="scroll-strip"]')
        ) {
          event.stopPropagation();
        }
      }}
      onClick={(event) => {
        if (
          event.detail > 0 &&
          event.target instanceof Element &&
          event.target.closest('[data-slot="scroll-strip"]')
        ) {
          input.current?.focus({ preventScroll: true });
        }
      }}
      onValueChange={(value) => {
        const next = scopes.find((item) => item === value);
        if (next) setScope(next);
      }}
    >
      <TabsList aria-label={m.search_scope()} activateOnFocus>
        {scopes.map((value) => (
          <TabsTrigger key={value} value={value}>
            {scopeLabels[value]()}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={scope} className="flex min-h-0 flex-col">
        <CommandList
          key={`${scope}/${keyword}`}
          label={m.search_results()}
          className="max-h-96 min-h-0 overscroll-contain"
        >
          {!pending || pending.status === "loading" ? (
            <div role="status" className="py-6 text-center">
              {m.search_loading()}
            </div>
          ) : pending.status === "error" ? (
            <CommandGroup heading={m.search_error()}>
              <CommandItem value="retry" onSelect={pending.retry}>
                {m.reload()}
              </CommandItem>
            </CommandGroup>
          ) : (
            <Results
              rows={rows}
              select={select}
              images={images?.status === "ready" ? images.value : undefined}
              samples={!keyword.trim() && scope === "all"}
            />
          )}
        </CommandList>
      </TabsContent>
    </Tabs>
  );
}

function Results({
  rows,
  select,
  images,
  samples,
}: {
  rows: ReturnType<typeof findResults>;
  select: (target: SearchTarget) => void;
  images: Record<string, string> | undefined;
  samples: boolean;
}) {
  const [limit, setLimit] = useState(pageSize);
  if (!rows.length) return <CommandEmpty>{m.search_empty()}</CommandEmpty>;
  function observeLastRow(element: HTMLDivElement | null) {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit(limit + pageSize);
      },
      {
        root: element.closest('[data-slot="command-list"]'),
        rootMargin: `0px 0px ${element.offsetHeight * preloadRows}px`,
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }
  return (
    <CommandGroup
      heading={samples ? m.search_samples() : undefined}
      aria-label={m.search_results()}
    >
      {rows.slice(0, limit).map(({ key, target, label }, index) => (
        <CommandItem
          key={key}
          ref={rows.length > limit && index === limit - 1 ? observeLastRow : undefined}
          value={key}
          onSelect={() => select(target)}
        >
          <SearchThumbnail target={target} image={searchImage(images, target)} />
          <span className="min-w-0 flex-1 type-name wrap-anywhere">{target.name}</span>
          <span className="max-w-2/5 text-right type-caption wrap-anywhere text-muted-foreground">
            {label}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}
