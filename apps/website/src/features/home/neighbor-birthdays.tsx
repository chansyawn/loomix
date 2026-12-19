import { useLoaderData } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { EntryLink, linkPressProps } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/utils";
import { upcomingBirthdays } from "./birthday-calendar";
import { loadBirthdays } from "./birthdays";
import { useBeijingDay } from "./use-beijing-day";
import styles from "./home.module.css";

export function NeighborBirthdays() {
  const initial = useLoaderData({ from: "/" });
  const today = useBeijingDay(initial.now);
  const resource = useResource(initial.birthdays === null ? loadBirthdays : undefined);
  const data = initial.birthdays ?? (resource?.status === "ready" ? resource.value : []);
  const birthdays = upcomingBirthdays(data, today).slice(0, 5);

  return (
    <section
      className={`${styles.birthdayCard} grid min-w-0 grid-rows-[auto_1fr] gap-3 rounded-3xl bg-muted p-3 pt-5 shadow-paper`}
    >
      <h2 className="px-3 font-heading text-base font-bold">
        <span className="journal-marker">{m.neighbor_birthdays()}</span>
      </h2>
      {resource?.status === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-1 self-center px-3">
          <p role="status" className="text-sm text-muted-foreground">
            {m.birthdays_failed()}
          </p>
          <Button size="xs" variant="ghost" onClick={resource.retry}>
            {m.retry()}
          </Button>
        </div>
      ) : birthdays.length === 0 ? (
        <p role="status" className="self-center px-3 text-sm text-muted-foreground">
          {resource?.status === "loading"
            ? m.loading()
            : m.list_empty({ title: m.neighbor_birthdays() })}
        </p>
      ) : (
        <ul className={`${styles.birthdays} -mx-3`}>
          {birthdays.map(({ id, name, avatar, month, day }) => (
            <li key={id} className="px-2">
              <EntryLink
                to="/neighbors/$id"
                params={{ id: String(id) }}
                {...linkPressProps}
                className={`${styles.birthdayLink} group flex h-full flex-col items-center gap-2 rounded-2xl px-0.5 py-2 hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors pressed:bg-pressed`}
              >
                <ResourceImage
                  image={avatar}
                  alt=""
                  variant="sticker"
                  className={`${styles.avatar} size-12 shrink-0`}
                />
                <span
                  className={`${styles.name} ${cardTitle} min-w-0 flex-1 text-center text-xs font-medium wrap-anywhere hyphens-auto group-pressed:text-link @xl/home:text-sm`}
                >
                  {name}
                </span>
                <span
                  className={cn(
                    styles.date,
                    "shrink-0 text-xs whitespace-nowrap tabular-nums",
                    month === today.month && day === today.day
                      ? "journal-marker font-semibold"
                      : "text-muted-foreground",
                  )}
                >
                  {m.month_day({ month, day })}
                </span>
              </EntryLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
