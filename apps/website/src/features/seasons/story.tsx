import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { DetailPhoto } from "@/features/wiki-pages/detail-page/artwork";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import type { Season } from "./data";
import { seasonLocation } from "./search";
import styles from "./season.module.css";

export function Story({ season, chapter }: { season: Season; chapter: number | null }) {
  const { volumes, storyQuest, wonderKeepsakes } = season;
  if (!volumes.length) return <PageEmpty title={m.list_empty({ title: m.season_story() })} />;
  return (
    <>
      {(storyQuest || wonderKeepsakes.length > 0) && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          {storyQuest && (
            <p className="min-w-0 flex-[1_1_20rem] type-reading text-pretty text-muted-foreground">
              {m.season_story_start({ quest: storyQuest })}
            </p>
          )}
          {!!wonderKeepsakes.length && (
            <Link
              {...seasonLocation(season.id, "keepsakes")}
              hash="wonder"
              className="ms-auto chapter-link"
            >
              {m.wonder_keepsakes()}
              <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
            </Link>
          )}
        </div>
      )}
      {volumes.map((volume) => (
        <DetailChapter id={`volume-${volume.id}`} key={volume.id} title={volume.name}>
          <p className="mb-4 type-body whitespace-pre-line text-muted-foreground">
            {volume.summary}
          </p>
          <div className="grid min-w-0 gap-5 @xl/page:gap-4">
            {volume.chapters.map((item) => (
              <article
                key={item.id}
                id={item.id === chapter ? "chapter" : undefined}
                data-anchor-context=""
                data-anchor-highlight=""
                tabIndex={-1}
                aria-labelledby={`cover-${item.id}`}
                className={styles.chapter}
              >
                <div className="relative aspect-5/3">
                  <DetailPhoto image={item.cover} alt={item.name} thumbnail />
                </div>
                <h3
                  id={`cover-${item.id}`}
                  tabIndex={-1}
                  data-anchor-highlight=""
                  className="type-title"
                >
                  {item.name}
                </h3>
                <p className="type-reading whitespace-pre-line">{item.summary}</p>
              </article>
            ))}
          </div>
        </DetailChapter>
      ))}
    </>
  );
}
