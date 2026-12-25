import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, CalendarDaysIcon, ExternalLinkIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Button } from "@/ui/components/button";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  AccordionTitle,
} from "@/ui/components/accordion";
import { ResourceImage, ResourcePhoto } from "@/features/resources/resource-image";
import type { Season } from "./data";

export function SeasonTime({ date, short = false }: { date: string; short?: boolean }) {
  const format = new Intl.DateTimeFormat(getLocale(), {
    timeZone: "Asia/Shanghai",
    calendar: "gregory",
    dateStyle: "medium",
    timeStyle: short ? undefined : "medium",
    hourCycle: "h23",
  });
  return (
    <time dateTime={date} className="tabular-nums">
      {format.format(new Date(date))}
    </time>
  );
}

export function StoryInstructions() {
  return <p>{m.season_story_start({ quest: m.new_planet_station() })}</p>;
}

function Instructions({ calendar }: Pick<Season, "calendar">) {
  return (
    <Accordion className="mt-1">
      <AccordionItem>
        <AccordionTrigger>
          <AccordionTitle>{m.season_instructions()}</AccordionTitle>
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2 type-body wrap-anywhere">
            {calendar && (
              <p className="flex flex-wrap gap-x-2">
                <strong>
                  {m.event_period()} · {m.server_cn()} (UTC+8)
                </strong>
                <span>
                  <SeasonTime date={calendar.startsAt} /> – <SeasonTime date={calendar.endsAt} />
                </span>
              </p>
            )}
            <p>{m.season_start({ quest: m.first_starsea_voyage() })}</p>
            <StoryInstructions />
            <p>
              {m.season_invitation()} {m.season_after()}
            </p>
            {calendar && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <a
                  className="inline-link"
                  href={calendar.announcement}
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.season_guide()}{" "}
                  <ExternalLinkIcon aria-hidden="true" className="inline size-3.5" />
                </a>
                <a
                  className="inline-link"
                  href={calendar.passAnnouncement}
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.pass_guide()}{" "}
                  <ExternalLinkIcon aria-hidden="true" className="inline size-3.5" />
                </a>
              </div>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function SeasonHeader({ season }: { season: Season }) {
  const { calendar, groups, name, subtitle, image, volumes } = season;
  const count = groups.reduce((total, group) => total + group.count, 0);
  const cover = volumes[0]?.chapters[0]?.cover ?? season.region.image;
  return (
    <div className="mb-4 min-w-0 card-panel @lg/page:p-5">
      <div className="grid min-w-0 items-center gap-x-6 gap-y-3 @xl/page:grid-cols-[minmax(0,1fr)_42%]">
        <div className="grid min-w-0 justify-items-start gap-2 wrap-anywhere @xl/page:ps-2">
          <div className="flex min-w-0 items-center gap-2">
            <ResourceImage
              variant="sticker"
              image={image}
              alt=""
              className="size-12 shrink-0"
              eager
            />
            <div className="min-w-0">
              <h2 className="type-page">{name}</h2>
              <p className="type-name text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          {calendar && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-body">
              <CalendarDaysIcon
                aria-hidden="true"
                className="hidden size-4 text-muted-foreground @sm/page:block"
              />
              <span>
                <SeasonTime date={calendar.startsAt} short /> –{" "}
                <SeasonTime date={calendar.endsAt} short />
              </span>
              <span className="type-caption text-muted-foreground">{m.server_cn()} (UTC+8)</span>
            </div>
          )}
          {count > 0 && (
            <Button
              variant="primary"
              className="mt-1 max-w-full whitespace-normal"
              nativeButton={false}
              render={<Link to="/omnidex" search={{ themeSeasons: [String(season.id)] }} />}
            >
              {m.season_all_items({ count })}
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          )}
        </div>
        {cover && (
          <div className="row-start-1 aspect-[2.25] w-full min-w-0 @xl/page:col-start-2 @xl/page:aspect-5/3 @xl/page:max-w-sm @xl/page:justify-self-end">
            <ResourcePhoto image={cover} alt="" eager />
          </div>
        )}
      </div>
      <Instructions calendar={calendar} />
    </div>
  );
}
