import { Await, useHydrated, useLoaderData } from "@tanstack/react-router";
import type { Temporal } from "temporal-polyfill";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { loadBirthdays, type Birthday } from "@/features/neighbors/birthdays";
import { useResource } from "@/features/resources/use-resource";
import { Button } from "@/ui/components/button";
import { upcomingBirthdays } from "./birthday-calendar";
import { SummaryContent, SummarySkeleton } from "./summary";
import styles from "./home.module.css";

export function NeighborBirthdays({ today }: { today: Temporal.PlainDate }) {
  const { birthdays } = useLoaderData({ from: "/" });
  return (
    <section className={`${styles.summaryCard} ${styles.birthdayCard}`}>
      <h2 className="px-2 type-title wrap-anywhere hyphens-auto">
        <span className="journal-marker">{m.neighbor_birthdays()}</span>
      </h2>
      <Await promise={birthdays} fallback={<SummarySkeleton kind="birthdays" />}>
        {(initial) => <BirthdayList initial={initial} today={today} />}
      </Await>
    </section>
  );
}

function BirthdayList({
  initial,
  today,
}: {
  initial: Birthday[] | null;
  today: Temporal.PlainDate;
}) {
  const hydrated = useHydrated();
  const resource = useResource(initial === null ? loadBirthdays : undefined);
  if (resource?.status === "loading") return <SummarySkeleton kind="birthdays" />;
  if (resource?.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-1 self-center px-3">
        <p role="status" className="type-body text-muted-foreground">
          {m.birthdays_failed()}
        </p>
        <Button size="sm" onClick={resource.retry}>
          {m.retry()}
        </Button>
      </div>
    );

  const birthdays = upcomingBirthdays(initial ?? resource?.value ?? [], today).slice(0, 6);
  if (!birthdays.length)
    return (
      <p role="status" className="self-center px-3 type-body text-muted-foreground">
        {m.list_empty({ title: m.neighbor_birthdays() })}
      </p>
    );
  const tomorrow = today.add({ days: 1 });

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
    <>
      {!hydrated && (
        <div className={styles.pendingBirthdays}>
          <SummarySkeleton kind="birthdays" />
        </div>
      )}
      <ul className={styles.birthdays}>
        {birthdays.map(({ id, name, avatar, month, day }) => (
          <li key={id}>
            <EntryLink
              to="/neighbors/$id"
              params={{ id: String(id) }}
              className={styles.summaryEntry}
            >
              <SummaryContent image={avatar} name={name}>
                {renderDate(month, day)}
              </SummaryContent>
            </EntryLink>
          </li>
        ))}
      </ul>
    </>
  );
}
