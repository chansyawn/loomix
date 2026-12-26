import { m } from "@/paraglide/messages.js";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import type { Season } from "./data";
import styles from "./season.module.css";

export function Story({ season, chapter }: { season: Season; chapter: number | null }) {
  const { volumes, storyQuest } = season;
  if (!volumes.length) return <PageEmpty title={m.list_empty({ title: m.season_story() })} />;
  return (
    <>
      {storyQuest && (
        <p className="type-reading text-pretty text-muted-foreground">
          {m.season_story_start({ quest: storyQuest })}
        </p>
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
                <div className="aspect-5/3 drop-shadow-photo">
                  <ResourcePhoto image={item.cover} alt={item.name} />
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
