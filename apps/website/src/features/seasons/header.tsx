import { useId } from "react";
import {
  ArrowUpRightIcon,
  BookOpenTextIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
} from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Button } from "@/ui/components/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from "@/ui/components/select";
import { cn } from "@/ui/lib/utils";
import { ResourceImage } from "@/features/resources/resource-image";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { seasonsByDate, seasonStatus } from "./calendar";
import type { Season } from "./data";
import styles from "./season.module.css";

export function SeasonTime({ date, short = false }: { date: string; short?: boolean }) {
  const format = new Intl.DateTimeFormat(getLocale(), {
    timeZone: "Asia/Shanghai",
    calendar: "gregory",
    ...(short
      ? { year: "numeric", month: "2-digit", day: "2-digit" }
      : { dateStyle: "medium", timeStyle: "medium", hourCycle: "h23" }),
  });
  return (
    <time dateTime={date} className="tabular-nums">
      {format.format(new Date(date))}
    </time>
  );
}

type Calendar = NonNullable<Season["calendar"]>;

function DateRange({ calendar, short }: { calendar: Calendar; short?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1">
      <SeasonTime date={calendar.startsAt} short={short} />
      <span>
        – <SeasonTime date={calendar.endsAt} short={short} />
      </span>
    </span>
  );
}

function Status({ calendar, now }: { calendar: Calendar; now: number }) {
  const status = seasonStatus(calendar, now);
  const labels = { active: m.season_active, upcoming: m.season_upcoming, ended: m.season_ended };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 type-caption text-muted-foreground",
        status === "active" && "text-link",
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {labels[status]()}
    </span>
  );
}

type HeaderProps = {
  season: Season;
  seasons: Season[];
  now: number;
  onSelect: (id: number) => void;
};

function SeasonName({ season, seasons, now, onSelect }: HeaderProps) {
  const name = <span className="journal-marker">{season.name}</span>;
  if (seasons.length === 1) return name;
  return (
    <Select
      value={season.id}
      onValueChange={(id) => {
        if (id !== null && id !== season.id) onSelect(id);
      }}
    >
      <SelectTrigger
        className={styles.switcher}
        aria-label={m.season_switch({ name: season.name })}
      >
        <span className="min-w-0 text-start type-page wrap-anywhere whitespace-normal">{name}</span>
      </SelectTrigger>
      <SelectContent align="start" className="w-80">
        <SelectGroup>
          {seasonsByDate(seasons).map((option) => (
            <SelectItem key={option.id} value={option.id}>
              <ResourceImage
                variant="sticker"
                image={option.image}
                alt=""
                className="size-10 shrink-0"
              />
              <span className="grid min-w-0 gap-0.5 text-start wrap-anywhere whitespace-normal">
                <span className="flex flex-wrap items-center gap-x-3">
                  <span className="type-name">{option.name}</span>
                  {option.calendar && <Status calendar={option.calendar} now={now} />}
                </span>
                {option.calendar && (
                  <span className="type-caption text-muted-foreground">
                    <DateRange calendar={option.calendar} short />
                  </span>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function Instructions({ season }: { season: Season }) {
  const [expanded, setExpanded] = useReadingState("expanded", false, `instructions-${season.id}`);
  const id = useId();
  const { calendar, entryQuest, postSeasonInvitation } = season;
  if (!calendar) return null;
  return (
    <>
      <Button
        aria-expanded={expanded}
        aria-controls={id}
        className={styles.instructions}
        onClick={() => setExpanded(!expanded)}
      >
        <BookOpenTextIcon aria-hidden="true" className="@max-2xl/page:hidden" />
        {m.season_instructions()}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 group-aria-expanded/button:rotate-180"
        />
      </Button>
      <dl
        id={id}
        hidden={!expanded}
        className="col-span-full mt-2 grid min-w-0 gap-x-4 gap-y-1 card-panel type-body wrap-anywhere @lg/page:grid-cols-[fit-content(30%)_minmax(0,1fr)] @lg/page:gap-y-2 [&>dt]:text-muted-foreground @max-lg/page:[&>dt:not(:first-child)]:mt-2"
      >
        <dt>{m.event_period()}</dt>
        <dd>
          <DateRange calendar={calendar} />
        </dd>
        {entryQuest && (
          <>
            <dt>{m.season_entry_label()}</dt>
            <dd>{m.season_start({ quest: entryQuest })}</dd>
          </>
        )}
        {postSeasonInvitation && (
          <>
            <dt>{m.season_invite_label()}</dt>
            <dd>{m.season_invitation(postSeasonInvitation)}</dd>
          </>
        )}
        <dt>{m.season_after_label()}</dt>
        <dd>{m.season_after()}</dd>
        <dt>{m.season_sources()}</dt>
        <dd className="flex flex-wrap gap-x-5 gap-y-2">
          <a className="inline-link" href={calendar.announcement} target="_blank" rel="noreferrer">
            {m.season_guide()} <ArrowUpRightIcon aria-hidden="true" className="inline size-3.5" />
          </a>
          <a
            className="inline-link"
            href={calendar.passAnnouncement}
            target="_blank"
            rel="noreferrer"
          >
            {m.travel_pass()} <ArrowUpRightIcon aria-hidden="true" className="inline size-3.5" />
          </a>
        </dd>
      </dl>
    </>
  );
}

export function SeasonHeader(props: HeaderProps) {
  const { season, now } = props;
  const { calendar } = season;
  return (
    <header className={styles.header}>
      <ResourceImage variant="sticker" image={season.image} alt="" className={styles.icon} eager />
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 wrap-anywhere">
        <h1 className="min-w-0 type-page">
          <SeasonName {...props} />
        </h1>
        <p className="type-name text-muted-foreground @max-lg/page:type-caption">
          {season.subtitle}
        </p>
      </div>
      {calendar && (
        <div className={styles.dates}>
          <Status calendar={calendar} now={now} />
          <span className="inline-flex items-center gap-1.5">
            <CalendarDaysIcon aria-hidden="true" className="size-3.5 shrink-0" />
            <DateRange calendar={calendar} short />
          </span>
          <span>{m.server_cn()} UTC+8</span>
        </div>
      )}
      <Instructions key={season.id} season={season} />
    </header>
  );
}
