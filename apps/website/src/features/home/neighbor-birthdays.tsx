import { useLoaderData } from "@tanstack/react-router";
import type { Temporal } from "temporal-polyfill";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { useResource } from "@/features/resources/use-resource";
import { Button } from "@/ui/components/button";
import { upcomingBirthdays } from "./birthday-calendar";
import { loadBirthdays } from "@/features/neighbors/birthdays";
import styles from "./home.module.css";

export function NeighborBirthdays({ today }: { today: Temporal.PlainDate }) {
  const initial = useLoaderData({ from: "/" });
  const tomorrow = today.add({ days: 1 });
  const resource = useResource(initial.birthdays === null ? loadBirthdays : undefined);
  const data = initial.birthdays ?? (resource?.status === "ready" ? resource.value : []);
  const birthdays = upcomingBirthdays(data, today).slice(0, 6);

  function renderDate(month: number, day: number) {
    if (month === today.month && day === today.day) {
      return <span className="journal-marker font-semibold">{m.today()}</span>;
    }
    if (month === tomorrow.month && day === tomorrow.day) {
      return <span className="font-medium">{m.tomorrow()}</span>;
    }
    return <span className="text-muted-foreground">{m.month_day({ month, day })}</span>;
  }

  return (
    <section
      className={`${styles.birthdayCard} journal-stitch relative grid min-w-0 card-panel shadow-paper`}
    >
      <h2 className="px-2 type-title wrap-anywhere hyphens-auto">
        <span className="journal-marker">{m.neighbor_birthdays()}</span>
      </h2>
      {resource?.status === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-1 self-center px-3">
          <p role="status" className="type-body text-muted-foreground">
            {m.birthdays_failed()}
          </p>
          <Button size="sm" onClick={resource.retry}>
            {m.retry()}
          </Button>
        </div>
      ) : birthdays.length === 0 ? (
        <p role="status" className="self-center px-3 type-body text-muted-foreground">
          {resource?.status === "loading"
            ? m.loading()
            : m.list_empty({ title: m.neighbor_birthdays() })}
        </p>
      ) : (
        <ul className={styles.birthdays}>
          {birthdays.map(({ id, name, avatar, month, day }) => (
            <li key={id}>
              <EntryLink
                to="/neighbors/$id"
                params={{ id: String(id) }}
                className="journal-shape control-feedback flex h-full flex-col items-center gap-1 py-1 text-center"
              >
                <ResourceImage
                  image={avatar}
                  alt=""
                  variant="sticker"
                  className="w-(--avatar-size) shrink-0"
                />
                <span className="max-w-full flex-1 type-name wrap-anywhere hyphens-auto link-label">
                  {name}
                </span>
                <span className="max-w-full shrink-0 type-caption wrap-anywhere hyphens-auto tabular-nums">
                  {renderDate(month, day)}
                </span>
              </EntryLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
