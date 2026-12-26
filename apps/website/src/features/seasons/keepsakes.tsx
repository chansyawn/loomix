import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { Keepsakes } from "@/features/neighbors/keepsakes";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { cn } from "@/ui/lib/utils";
import type { Season, SeasonsData } from "./data";
import { SeasonTime } from "./header";
import { seasonLocation, wonderAnchor } from "./search";
import { WonderTrade } from "./wonder-trade";

function OrdinaryKeepsakes({ ordinaryCurrencies }: Pick<SeasonsData, "ordinaryCurrencies">) {
  return ordinaryCurrencies.map((currency) => (
    <EntryLink
      key={currency.id}
      {...omnidexEntryLocation(currency)}
      hash="keepsake-payments"
      className="inline-link"
    >
      {m.ordinary_keepsakes()}
      {ordinaryCurrencies.length > 1 && ` · ${currency.name}`}
    </EntryLink>
  ));
}

function Passes({ season }: { season: Season }) {
  const { calendar, passDescription, dailyPassRewards, wonderPassRewards, currency, endReturn } =
    season;
  return (
    <DetailChapter id="passes" title={m.travel_pass()}>
      <div className="grid min-w-0 gap-4">
        <p>{passDescription}</p>
        <div className="grid min-w-0 gap-3 @xl/page:grid-cols-2">
          <section className="min-w-0 space-y-2 card-panel">
            <h3 className="type-title">{m.travel_pass()}</h3>
            <p className="type-body text-muted-foreground">{m.pass_daily()}</p>
            <Rewards entries={dailyPassRewards} />
          </section>
          <section className="min-w-0 space-y-2 card-panel">
            <h3 className="type-title">{m.wonder_pass()}</h3>
            <p className="type-body text-muted-foreground">
              {m.pass_upgrade({ pass: m.travel_pass() })}
            </p>
            <Rewards entries={wonderPassRewards} />
          </section>
        </div>
        {calendar && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 type-body">
            <strong>{m.server_cn()} (UTC+8)</strong>
            <span>
              {m.pass_sale_end()} <SeasonTime date={calendar.purchaseEndsAt} />
            </span>
            <span>
              {m.pass_valid_end()} <SeasonTime date={calendar.endsAt} />
            </span>
          </div>
        )}
        <div className="grid min-w-0 gap-2 border-t pt-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <RewardLink item={currency} layout="inline" />
            {endReturn && <RewardLink item={endReturn} layout="inline" />}
          </div>
          {endReturn && (
            <p>{m.season_return({ currency: currency.name, footprints: endReturn.name })}</p>
          )}
          <p>
            {m.season_currency_hint({
              currency: currency.name,
              daily: m.daily_footprints(),
              shop: m.curio_emporium(),
              box: m.quirky_box(),
            })}
          </p>
        </div>
      </div>
    </DetailChapter>
  );
}

export function SeasonKeepsakes({
  season,
  ended,
  neighbor,
  ordinaryCurrencies,
}: {
  season: Season;
  ended: boolean;
  neighbor: number | null;
  ordinaryCurrencies: SeasonsData["ordinaryCurrencies"];
}) {
  const neighbors = season.neighbors.filter((person) => person.keepsakes.length);
  const selected = neighbors.find((person) => person.id === neighbor) ?? neighbors[0];
  return (
    <>
      {ended && (
        <p className="border-s-2 ps-3 text-muted-foreground">{m.season_exchange_ended()}</p>
      )}
      {!!season.wonderKeepsakes.length && (
        <DetailChapter
          id="wonder"
          title={m.wonder_keepsakes()}
          link={{ label: m.season_story(), destination: seasonLocation(season.id, "story") }}
        >
          <p className="type-body text-muted-foreground">
            {m.wonder_condition({ pass: m.travel_pass() })}
          </p>
          <div className="mt-3 grid min-w-0 gap-3 @3xl/page:grid-cols-3">
            {season.wonderKeepsakes.map((row) => (
              <div
                key={row.id}
                id={wonderAnchor(row.id)}
                data-anchor-highlight=""
                tabIndex={-1}
                className="min-w-0 scroll-mt-4 card-panel"
              >
                <WonderTrade row={row} />
              </div>
            ))}
          </div>
        </DetailChapter>
      )}
      {selected && (
        <DetailChapter id="friend-switch" title={m.neighbor_keepsakes()}>
          <nav aria-label={m.season_neighbors()} className="mb-3 flex min-w-0 flex-wrap gap-1">
            {neighbors.map((person) => (
              <Link
                key={person.id}
                to="/seasons"
                search={{ season: season.id, view: "keepsakes", neighbor: person.id }}
                hash="friend-switch"
                aria-current={selected.id === person.id ? "page" : undefined}
                className={cn(
                  "flex min-w-0 items-center gap-1 rounded-xl px-2 py-1 type-name hover:bg-muted",
                  selected.id === person.id && "bg-muted text-link",
                )}
              >
                <ResourceImage
                  image={person.avatar}
                  variant="sticker"
                  alt=""
                  className="size-10 shrink-0 artwork-lift"
                />
                <span>{person.name}</span>
              </Link>
            ))}
          </nav>
          <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <EntryLink
              to="/neighbors/$id"
              params={{ id: String(selected.id) }}
              hash="keepsakes"
              className="inline-link"
            >
              {selected.name} · {m.keepsakes()}
            </EntryLink>
            {selected.hasCompanionGifts && (
              <EntryLink
                to="/neighbors/$id"
                params={{ id: String(selected.id) }}
                hash="companion-gifts"
                className="inline-link"
              >
                {m.companion_gifts()}
              </EntryLink>
            )}
            <OrdinaryKeepsakes ordinaryCurrencies={ordinaryCurrencies} />
          </div>
          <Keepsakes entries={selected.keepsakes} name={selected.name} />
        </DetailChapter>
      )}
      <Passes season={season} />
    </>
  );
}
