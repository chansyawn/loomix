import { ChevronDownIcon, TicketIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { serverTimeLabel } from "@/features/game-server/servers";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import type { Season } from "./data";
import type { ServerSeason } from "./calendar";
import { SeasonTime } from "./header";
import { NeighborKeepsakes } from "./neighbor-keepsakes";
import { wonderExchange } from "./reward-comparison";
import { wonderAnchor } from "./search";
import styles from "./keepsakes.module.css";

function WonderKeepsakes({ season }: { season: Season }) {
  const entries = season.wonderKeepsakes;
  const exchange = wonderExchange(season);
  if (!exchange) return null;
  const { unitCost, sharedSource, sources } = exchange;
  // 320px 屏幕上三列贴纸下方每行约能容纳 6 个全角字，长名称整组切换为图文行。
  const longNames = entries.some(({ reward }) => reward.item.name.length > 12);
  return (
    <DetailChapter id="wonder" title={m.wonder_keepsakes()}>
      <p className="mb-3 type-body text-pretty text-muted-foreground">
        {m.wonder_condition({ pass: m.travel_pass() })}
      </p>
      <ul className={styles.wonders} data-long-names={longNames || undefined}>
        {entries.map(({ id, reward, cost }) => (
          <li key={id} id={wonderAnchor(id)} data-anchor-highlight="" tabIndex={-1}>
            <RewardLink
              item={reward.item}
              quantity={reward.quantity === 1 ? undefined : reward.quantity}
              layout="primary"
            />
            {!unitCost && (
              <span className="flex flex-wrap items-center gap-1 type-caption text-muted-foreground">
                {m.redeem_cost()}
                <RewardLink {...cost} layout="inline" />
              </span>
            )}
          </li>
        ))}
      </ul>
      {(unitCost || sources.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 type-body">
          {unitCost && (
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5">
              <span className="text-muted-foreground">{m.wonder_unit_cost()}</span>
              <RewardLink {...unitCost} layout="inline" />
            </div>
          )}
          {sharedSource?.requiresPass ? (
            <p className="text-pretty text-muted-foreground">
              {m.wonder_source({ rank: sharedSource.rank, count: sharedSource.reward.quantity })}
            </p>
          ) : (
            sources.map(({ neighbor, row }) => (
              <span key={row.id} className="text-muted-foreground">
                {neighbor.name} · {m.reward_tier({ rank: row.rank })} ·{" "}
                {row.requiresPass ? m.pass_keepsakes() : m.standard_keepsakes()} ·{" "}
                {row.reward.item.name} ×{row.reward.quantity}
              </span>
            ))
          )}
        </div>
      )}
    </DetailChapter>
  );
}

function Passes({ season }: { season: ServerSeason }) {
  const hash = useAnchorHash();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useReadingState("expanded", false, `passes-${season.id}`);
  const linked = hash === "passes" || hash === "pass-panel";
  const open = expanded || linked;
  function toggle() {
    setExpanded(!open);
    if (linked)
      void navigate({
        to: ".",
        search: true,
        hash: "",
        state: true,
        replace: true,
        resetScroll: false,
      });
  }
  const { period, passDescription, dailyPassRewards, wonderPassRewards, currency, endReturn } =
    season;
  return (
    <div className="grid min-w-0 gap-2">
      <Button
        id="passes"
        data-anchor-highlight=""
        aria-expanded={open}
        aria-controls="pass-panel"
        className={`${styles.toggle} justify-self-start`}
        onClick={toggle}
      >
        <TicketIcon aria-hidden className="@max-xs/page:hidden" />
        {m.season_exchange_guide()}
        <ChevronDownIcon aria-hidden className="size-3.5 group-aria-expanded/button:rotate-180" />
      </Button>
      <div id="pass-panel" hidden={!open} className="grid min-w-0 gap-4 card-panel type-body">
        <p>{passDescription}</p>
        <div className="grid min-w-0 gap-4 @3xl/page:grid-cols-[1fr_1.3fr]">
          <section className="min-w-0 space-y-2">
            <h3 className="type-title">{m.travel_pass()}</h3>
            <p className="text-muted-foreground">{m.pass_daily()}</p>
            <Rewards entries={dailyPassRewards} />
          </section>
          <section className="min-w-0 space-y-2 border-dashed @max-3xl/page:border-t @max-3xl/page:pt-3 @3xl/page:border-s @3xl/page:ps-4">
            <h3 className="type-title">{m.wonder_pass()}</h3>
            <p className="text-muted-foreground">{m.pass_upgrade({ pass: m.travel_pass() })}</p>
            <Rewards entries={wonderPassRewards} hideSingleQuantity />
          </section>
        </div>
        {period && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-dashed py-3">
            <strong>{serverTimeLabel(period.server)}</strong>
            <span>
              {m.pass_sale_end()} <SeasonTime date={period.purchaseEndsAt} />
            </span>
            <span>
              {m.pass_valid_end()} <SeasonTime date={period.passEndsAt} />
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
  season: ServerSeason;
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
        <Passes season={season} />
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
