import { Link } from "@tanstack/react-router";
import { ChevronDownIcon, ChevronRightIcon, TicketIcon } from "lucide-react";
import { useState } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import type { Season } from "./data";
import { SeasonTime } from "./header";
import { NeighborKeepsakes } from "./neighbor-keepsakes";
import { sameAmount } from "./reward-comparison";
import { keepsakeAnchor, seasonLocation, wonderAnchor } from "./search";
import styles from "./keepsakes.module.css";

function WonderKeepsakes({ season }: { season: Season }) {
  const entries = season.wonderKeepsakes;
  const first = entries[0];
  if (!first) return null;
  const common = entries.every(({ cost }) => sameAmount(cost, first.cost));
  // 320px 屏幕上三列贴纸下方每行约能容纳 6 个全角字，长名称整组切换为图文行。
  const longNames = entries.some(({ reward }) => reward.item.name.length > 12);
  return (
    <DetailChapter
      id="wonder"
      title={m.wonder_keepsakes()}
      link={
        season.volumes.length
          ? { label: m.season_story(), destination: seasonLocation(season.id, "story") }
          : undefined
      }
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 type-body">
        <p className="text-pretty text-muted-foreground">
          {m.wonder_condition({ pass: m.travel_pass() })}
        </p>
        {common && (
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-muted-foreground">{m.wonder_unit_cost()}</span>
            <RewardLink {...first.cost} layout="inline" />
          </div>
        )}
      </div>
      <ul className={styles.wonders} data-long-names={longNames || undefined}>
        {entries.map(({ id, reward, cost }) => (
          <li key={id} id={wonderAnchor(id)} data-anchor-highlight="" tabIndex={-1}>
            <RewardLink
              item={reward.item}
              quantity={reward.quantity === 1 ? undefined : reward.quantity}
              layout="primary"
            />
            {!common && (
              <span className="flex flex-wrap items-center gap-1 type-caption text-muted-foreground">
                {m.redeem_cost()}
                <RewardLink {...cost} layout="inline" />
              </span>
            )}
          </li>
        ))}
      </ul>
    </DetailChapter>
  );
}

function BellSource({
  season,
  selected,
}: {
  season: Season;
  selected: Season["neighbors"][number];
}) {
  const bell = season.wonderKeepsakes[0]?.cost.item;
  if (!bell) return null;
  const source = (person: Season["neighbors"][number]) =>
    person.keepsakes.find((row) => row.reward.item.id === bell.id);
  const grant = source(selected);
  if (!grant) return null;
  const common = season.neighbors.every((person) => source(person)?.rank === grant.rank);
  return (
    <Link
      to="/seasons"
      search={{ season: season.id, view: "keepsakes", neighbor: selected.id }}
      hash={keepsakeAnchor(grant.id)}
      className="chapter-link @max-sm/page:type-caption"
    >
      <ResourceImage image={bell.image} alt="" variant="thumbnail" className="size-5 shrink-0" />
      {common
        ? m.wonder_source({ currency: bell.name, rank: grant.rank })
        : `${bell.name} · ${selected.name} · ${m.reward_tier({ rank: grant.rank })}`}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </Link>
  );
}

function Passes({ season, selected }: { season: Season; selected?: Season["neighbors"][number] }) {
  const hash = useAnchorHash();
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? (hash === "passes" || hash === "pass-panel");
  const { calendar, passDescription, dailyPassRewards, wonderPassRewards, currency, endReturn } =
    season;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <Button
          id="passes"
          data-anchor-highlight=""
          aria-expanded={open}
          aria-controls="pass-panel"
          className={styles.toggle}
          onClick={() => setExpanded(!open)}
        >
          <TicketIcon aria-hidden className="@max-xs/page:hidden" />
          {m.season_exchange_guide()}
          <ChevronDownIcon aria-hidden className="size-3.5 group-aria-expanded/button:rotate-180" />
        </Button>
        {selected && <BellSource season={season} selected={selected} />}
      </div>
      <div id="pass-panel" hidden={!open} className="grid min-w-0 gap-4 card-panel type-body">
        <p>{passDescription}</p>
        <div className="grid min-w-0 gap-4 @2xl/page:grid-cols-[1fr_1.3fr]">
          <section className="min-w-0 space-y-2">
            <h3 className="type-title">{m.travel_pass()}</h3>
            <p className="text-muted-foreground">{m.pass_daily()}</p>
            <Rewards entries={dailyPassRewards} />
          </section>
          <section className="min-w-0 space-y-2 border-dashed @max-2xl/page:border-t @max-2xl/page:pt-3 @2xl/page:border-s @2xl/page:ps-4">
            <h3 className="type-title">{m.wonder_pass()}</h3>
            <p className="text-muted-foreground">{m.pass_upgrade({ pass: m.travel_pass() })}</p>
            <Rewards entries={wonderPassRewards} hideSingleQuantity />
          </section>
        </div>
        {calendar && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-dashed py-3">
            <strong>{m.server_cn()} UTC+8</strong>
            <span>
              {m.pass_sale_end()} <SeasonTime date={calendar.purchaseEndsAt} />
            </span>
            <span>
              {m.pass_valid_end()} <SeasonTime date={calendar.endsAt} />
            </span>
          </div>
        )}
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <RewardLink item={currency} layout="inline" />
            {endReturn && <RewardLink item={endReturn} layout="inline" />}
          </div>
          <p className="type-reading">
            {m.season_currency_hint({
              currency: currency.name,
              daily: m.daily_footprints(),
              shop: m.curio_emporium(),
              box: m.quirky_box(),
            })}
            {endReturn && (
              <> {m.season_return({ currency: currency.name, footprints: endReturn.name })}</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export function SeasonKeepsakes({
  season,
  ended,
  neighbor,
  compare,
  onCompare,
}: {
  season: Season;
  ended: boolean;
  neighbor: number | null;
  compare: boolean;
  onCompare: () => void;
}) {
  const neighbors = season.neighbors.filter((person) => person.keepsakes.length);
  const selected = neighbors.find((person) => person.id === neighbor) ?? neighbors[0];
  return (
    <>
      {ended && (
        <p className="border-s-2 ps-3 text-muted-foreground">{m.season_exchange_ended()}</p>
      )}
      <div className="grid min-w-0 gap-3">
        <WonderKeepsakes season={season} />
        <Passes season={season} selected={selected} />
      </div>
      {selected && (
        <NeighborKeepsakes
          seasonId={season.id}
          neighbors={neighbors}
          selected={selected}
          compare={compare}
          onCompare={onCompare}
        />
      )}
    </>
  );
}
