import { m } from "@/paraglide/messages.js";
import { useState, type RefObject } from "react";
import { useRouter } from "@tanstack/react-router";
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/ui/components/command";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { neighborsItem } from "@/features/neighbors/navigation";
import { starseaItem } from "@/features/starsea/navigation";
import { IsletIcon } from "@/features/starsea/islet-icon";
import { vignettesItem } from "@/features/vignettes/navigation";
import { omnidexCategory } from "@/features/omnidex/category";
import { omnidexItem, omnidexNavigation } from "@/features/omnidex/list-navigation";
import { flowersItem, toolsNavigation } from "@/features/site-shell/tools-navigation";
import { loadSearchImages, loadSearchRows, searchImage } from "./data";
import { searchLocation } from "./location";
import { findResults, scopes, scopeLabels, type Scope, type SearchTarget } from "./search";

const pageSize = 20;

function resultIcon(target: SearchTarget) {
  switch (target.kind) {
    case "tool":
      return toolsNavigation.items.find((item) => item.to === target.id)?.icon ?? flowersItem.icon;
    case "flowerSeries":
      return flowersItem.icon;
    case "neighbor":
      return neighborsItem.icon;
    case "region":
    case "islet":
      return starseaItem.icon;
    case "vignette":
      return vignettesItem.icon;
    default: {
      const category =
        target.kind === "item"
          ? omnidexCategory({ kind: target.itemKind })
          : target.kind === "collection"
            ? omnidexCategory(target)
            : target.kind === "card"
              ? omnidexCategory({ kind: target.cardKind })
              : target.kind === "blueprint"
                ? "miscellaneous"
                : "construction";
      return (
        omnidexNavigation.items.find((item) => item.to === `/${category}`)?.icon ?? omnidexItem.icon
      );
    }
  }
}

function revealScope(tab: HTMLElement) {
  const list = tab.parentElement;
  if (!list) return;
  const bounds = list.getBoundingClientRect();
  const { left, right } = tab.getBoundingClientRect();
  const inset = 16;
  if (left < bounds.left + inset) list.scrollLeft += left - bounds.left - inset;
  else if (right > bounds.right - inset) list.scrollLeft += right - bounds.right + inset;
}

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
  const images = useResource(loadSearchImages);
  const rows = data?.status === "ready" ? findResults(data.value, keyword, scope) : [];
  function select(target: SearchTarget) {
    const location = searchLocation(target, router.state.location);
    close();
    void router.navigate(location);
  }
  return (
    <Tabs
      className="min-h-0 min-w-0"
      value={scope}
      onValueChange={(value) => {
        const next = scopes.find((item) => item === value);
        if (next) setScope(next);
      }}
    >
      <TabsList
        variant="marker"
        aria-label={m.search_scope()}
        activateOnFocus
        className="no-scrollbar w-full shrink-0 justify-start overflow-x-auto overflow-y-hidden"
        onKeyDown={(event) => {
          if (event.key !== "Escape") event.stopPropagation();
        }}
      >
        {scopes.map((value) => (
          <TabsTrigger
            key={value}
            value={value}
            onFocus={(event) => revealScope(event.currentTarget)}
            onClick={(event) => {
              revealScope(event.currentTarget);
              if (event.detail > 0) input.current?.focus({ preventScroll: true });
            }}
          >
            {scopeLabels[value]()}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={scope} className="flex min-h-0 flex-col">
        <CommandList label={m.search_results()} className="max-h-96 min-h-0 overscroll-contain">
          {!data || data.status === "loading" ? (
            <div role="status" className="py-6 text-center">
              {m.search_loading()}
            </div>
          ) : data.status === "error" ? (
            <CommandGroup heading={m.search_error()}>
              <CommandItem value="retry" onSelect={data.retry}>
                {m.reload()}
              </CommandItem>
            </CommandGroup>
          ) : (
            <Results
              key={`${scope}/${keyword}`}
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
  const next = rows[limit];
  return (
    <CommandGroup
      heading={samples ? m.search_samples() : undefined}
      aria-label={m.search_results()}
    >
      {rows.slice(0, limit).map(({ key, target, label }) => {
        const Icon = resultIcon(target);
        const image = searchImage(images, target);
        const fallback = <Icon aria-hidden className="size-5 text-muted-foreground" />;
        return (
          <CommandItem key={key} value={key} onSelect={() => select(target)}>
            {target.kind === "islet" && image ? (
              <IsletIcon image={image} className="size-8" fallback={fallback} />
            ) : (
              <ResourceImage
                variant="thumbnail"
                className="size-8 shrink-0"
                alt=""
                image={image}
                fallback={fallback}
              />
            )}
            <span className="min-w-0 flex-1 font-heading font-medium wrap-anywhere">
              {target.name}
            </span>
            <span className="max-w-2/5 text-right text-xs wrap-anywhere text-muted-foreground">
              {label}
            </span>
          </CommandItem>
        );
      })}
      {next && (
        <CommandItem
          className="justify-center"
          value={next.key}
          onSelect={() => setLimit(limit + pageSize)}
        >
          {m.search_more({ shown: limit, total: rows.length })}
        </CommandItem>
      )}
    </CommandGroup>
  );
}
