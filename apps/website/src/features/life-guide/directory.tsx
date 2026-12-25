import { ChevronRightIcon, VideoIcon } from "lucide-react";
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
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import type { GuideResult, GuideSearch, resolveGuide } from "./search";

export function GuideDirectory({
  search,
  model,
  onSelect,
  onChange,
}: {
  search: GuideSearch;
  model: ReturnType<typeof resolveGuide>;
  onSelect: (entry: GuideResult, button: HTMLButtonElement) => void;
  onChange: (search: GuideSearch, replace?: boolean) => void;
}) {
  function entries(results: GuideResult[], label: string) {
    return (
      <ScrollableMenu label={label} activeValue={model.article?.pages[0]?.id} className="-mx-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          {results.map((entry) => {
            const { article, target, excerpt } = entry;
            const first = article.pages[0]!;
            const selected = article === model.article;
            return (
              <button
                key={first.id}
                type="button"
                onClick={(event) => onSelect(entry, event.currentTarget)}
                aria-pressed={selected}
                className="control-row flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-xl p-2 text-start focus-visible:control-focus-inset"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
                  <span className="type-body">{first.title}</span>
                  {model.results && (
                    <span className="line-clamp-2 type-caption text-muted-foreground">
                      {excerpt ??
                        (first.title === target.title ? article.category.name : target.title)}
                    </span>
                  )}
                </span>
                {article.pages.some(({ videoId }) => videoId) && (
                  <VideoIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-label={m.life_guide_video()}
                  />
                )}
                {selected && <ChevronRightIcon className="size-4 shrink-0" aria-hidden />}
              </button>
            );
          })}
        </div>
      </ScrollableMenu>
    );
  }
  const label = m.filter_search_label({ label: m.nav_life_guide() });
  return (
    <>
      <SearchInput
        ariaLabel={label}
        placeholder={m.life_guide_search()}
        value={search.q}
        onValueChange={(q) => onChange({ ...search, q, page: null }, true)}
      />
      {model.results ? (
        model.results.length ? (
          entries(model.results, label)
        ) : (
          <PageEmpty title={m.list_no_matches({ title: m.nav_life_guide() })} />
        )
      ) : (
        <div className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto px-2">
          <Accordion
            value={model.category ? [model.category.id] : []}
            className="min-h-0"
            onValueChange={([category]: number[]) => {
              if (category !== undefined) onChange({ ...search, category, page: null });
            }}
          >
            {model.groups.map(({ category, results }) => (
              <AccordionItem
                key={category.id}
                value={category.id}
                className="flex shrink-0 flex-col data-open:min-h-36 data-open:shrink"
              >
                <AccordionTrigger aria-disabled={model.category === category}>
                  <ResourceImage
                    image={category.icon}
                    alt=""
                    variant="sticker"
                    className="size-7 shrink-0"
                  />
                  <AccordionTitle>{category.name}</AccordionTitle>
                  <FilterCount count={results.length} />
                </AccordionTrigger>
                <AccordionContent contained>{entries(results, category.name)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      )}
    </>
  );
}
