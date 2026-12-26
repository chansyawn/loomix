import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { cn } from "@/ui/lib/utils";
import type { Season } from "./data";
import { seasonLocation } from "./search";

function chapterLocation(season: number, chapter: number) {
  return { to: "/seasons", search: { season, view: "story", chapter }, hash: "chapter" } as const;
}

export function Story({ season, chapter }: { season: Season; chapter: number | null }) {
  const chapters = season.volumes.flatMap((volume) => volume.chapters);
  if (!chapters.length) return <PageEmpty title={m.list_empty({ title: m.season_story() })} />;
  const position = chapters.findIndex((item) => item.id === chapter);
  const active = chapters[position];
  const previous = chapters[position - 1];
  const next = chapters[position + 1];
  return (
    <>
      {season.storyQuest && (
        <p className="text-muted-foreground">
          {m.season_story_start({ quest: season.storyQuest })}
        </p>
      )}
      {active && (
        <article
          key={active.id}
          id="chapter"
          tabIndex={-1}
          data-anchor-highlight=""
          className="grid min-w-0 scroll-mt-4 gap-4 card-panel @2xl/page:grid-cols-[45%_1fr]"
        >
          <div className="aspect-5/3 w-full max-w-lg justify-self-center">
            <ResourcePhoto image={active.cover} alt={active.name} eager />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h2 className="type-section">{active.name}</h2>
              <Button
                nativeButton={false}
                render={
                  <Link {...seasonLocation(season.id, "story")} hash={`cover-${active.id}`} />
                }
                iconOnly
                aria-label={m.collapse_group({ label: active.name })}
              >
                <XIcon />
              </Button>
            </div>
            <p className="type-reading whitespace-pre-line">{active.summary}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
              {previous && (
                <Link
                  {...chapterLocation(season.id, previous.id)}
                  className="inline-flex items-center gap-1 inline-link"
                >
                  <ArrowLeftIcon aria-hidden="true" className="size-4" />
                  {m.previous_chapter()}
                </Link>
              )}
              {next && (
                <Link
                  {...chapterLocation(season.id, next.id)}
                  className="ms-auto inline-flex items-center gap-1 inline-link"
                >
                  {m.next_chapter()}
                  <ArrowRightIcon aria-hidden="true" className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </article>
      )}
      {season.volumes.map((volume) => (
        <DetailChapter id={`volume-${volume.id}`} key={volume.id} title={volume.name}>
          <p className="mb-3 type-body whitespace-pre-line text-muted-foreground">
            {volume.summary}
          </p>
          <div className="grid min-w-0 grid-cols-1 gap-4 @sm/page:grid-cols-2 @xl/page:grid-cols-3">
            {volume.chapters.map((item) => (
              <Link
                key={item.id}
                id={`cover-${item.id}`}
                data-anchor-highlight=""
                {...chapterLocation(season.id, item.id)}
                aria-current={active?.id === item.id ? "page" : undefined}
                className={cn(
                  "grid min-w-0 scroll-mt-4 content-start gap-2 rounded-xl type-name hover:text-link",
                  active?.id === item.id && "text-link",
                )}
              >
                <span className="aspect-5/3 w-full">
                  <ResourcePhoto image={item.cover} alt="" />
                </span>
                <span className="text-center">{item.name}</span>
              </Link>
            ))}
          </div>
        </DetailChapter>
      ))}
    </>
  );
}
