import { m } from "@/paraglide/messages.js";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { ResourceImage } from "@/features/resources/resource-image";
import { keepsakeAnchor } from "@/features/seasons/search";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { Badge } from "@/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import type { KeepsakeRow } from "./reward-data";
import { keepsakeTiers, type KeepsakeTier } from "./keepsake-tiers";
import styles from "./keepsakes.module.css";

export function keepsakeLabel(row: KeepsakeRow) {
  const rank = m.reward_tier({ rank: row.rank });
  return row.requiresPass ? `${rank} · ${m.pass_keepsakes()}` : rank;
}

export function keepsakeLocation(neighborId: number, id: number) {
  return {
    to: "/neighbors/$id",
    params: { id: String(neighborId) },
    hash: keepsakeAnchor(id),
  } as const;
}

export function ExchangeCost({ row }: { row: KeepsakeRow }) {
  return (
    <div className="grid min-w-0 gap-1 type-caption">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        {row.cost.quantity === 0 ? (
          <span className="text-muted-foreground">{m.pass_no_extra()}</span>
        ) : (
          <>
            {!!row.repeatCost && (
              <span className="text-muted-foreground">{m.first_redemption()}</span>
            )}
            <RewardLink {...row.cost} inline />
          </>
        )}
      </div>
      {row.repeatCost && (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="text-muted-foreground">{m.redeem_again()}</span>
          <RewardLink {...row.repeatCost} inline />
        </div>
      )}
    </div>
  );
}

type KeepsakeGroup = { name: string; entries: KeepsakeRow[] };

function PassHint() {
  return (
    <HintTooltip label={m.pass_guide()} content={m.pass_tier_hint({ pass: m.travel_pass() })} />
  );
}

function Cost({ amount, currency }: { amount: KeepsakeRow["cost"]; currency: number }) {
  const { item, quantity } = amount;
  if (currency !== item.id) return <RewardLink item={item} quantity={quantity} inline />;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <ResourceImage
        image={item.image}
        alt=""
        variant="thumbnail"
        className="size-4 @min-[36rem]/keepsakes:hidden"
      />
      {quantity}
      <span className="sr-only">{item.name}</span>
    </span>
  );
}

function Prize({
  entry,
  hasPass,
  ownCost,
  target,
}: {
  entry?: KeepsakeRow;
  hasPass: boolean;
  ownCost?: boolean;
  target?: string;
}) {
  if (!entry)
    return (
      <TableCell className="@max-[36rem]/keepsakes:hidden">
        <span className="text-muted-foreground">—</span>
      </TableCell>
    );
  const { reward, repeatCost, cost, requiresPass } = entry;
  return (
    <TableCell className={hasPass || !repeatCost ? styles.prize : undefined}>
      <div
        id={keepsakeAnchor(entry.id)}
        tabIndex={-1}
        data-anchor-highlight=""
        className="flex min-w-0 items-center gap-2 rounded-lg"
      >
        {hasPass && (
          <span
            aria-hidden="true"
            className="w-[min(19cqi,4.5rem)] shrink-0 type-caption text-muted-foreground @min-[36rem]/keepsakes:hidden"
          >
            {requiresPass ? m.keepsake_pass_short() : m.keepsake_standard_short()}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
          {target && (
            <span className="w-full type-caption text-link">
              {target}
              {hasPass && ` · ${requiresPass ? m.pass_keepsakes() : m.standard_keepsakes()}`}
            </span>
          )}
          <RewardLink
            item={reward.item}
            quantity={reward.quantity === 1 ? undefined : reward.quantity}
            inline
          />
          {ownCost && (
            <span className={styles.note}>
              {m.first_cost()} <Cost amount={cost} currency={cost.item.id} />
            </span>
          )}
          {hasPass && repeatCost && (
            <span className={styles.note}>
              {m.repeat_short()} <Cost amount={repeatCost} currency={cost.item.id} />
            </span>
          )}
        </div>
      </div>
    </TableCell>
  );
}

function TierRow({
  tier: { rank, standard, pass, first },
  hasPass,
  hash,
  name,
}: {
  tier: KeepsakeTier;
  hasPass: boolean;
  hash: string;
  name: string;
}) {
  const main = (
    <Prize
      entry={standard}
      hasPass={hasPass}
      target={standard && hash === keepsakeAnchor(standard.id) ? name : undefined}
    />
  );
  return (
    <TableRow data-anchor-context="">
      <TableHead scope="row" className={styles.rank}>
        <span>{m.reward_tier({ rank })}</span>
        {!standard && <Badge>{m.keepsake_pass_only()}</Badge>}
      </TableHead>
      {!hasPass && main}
      <TableCell className={styles.first}>
        <Cost amount={first} currency={first.item.id} />
      </TableCell>
      {hasPass ? (
        <>
          {main}
          <Prize
            entry={pass}
            hasPass
            ownCost={!!standard && !!pass?.cost.quantity}
            target={pass && hash === keepsakeAnchor(pass.id) ? name : undefined}
          />
        </>
      ) : (
        <TableCell
          className={cn(styles.repeat, !standard?.repeatCost && "@max-[36rem]/keepsakes:hidden")}
        >
          {standard?.repeatCost ? (
            <span className="inline-flex flex-wrap items-center justify-end gap-x-1">
              <span
                aria-hidden="true"
                className="type-caption text-muted-foreground @min-[36rem]/keepsakes:hidden"
              >
                {m.repeat_short()}
              </span>
              <Cost amount={standard.repeatCost} currency={first.item.id} />
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
      )}
    </TableRow>
  );
}

export function Keepsakes({ entries, name }: KeepsakeGroup) {
  const hash = useAnchorHash();
  return (
    <div className="@container/keepsakes grid min-w-0 gap-4">
      {keepsakeTiers(entries).map(({ currency, tiers, hasPass }) => (
        <div key={currency.id} className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="type-body text-muted-foreground">{m.redeem_cost()}</span>
            <RewardLink item={currency} inline />
            {hasPass && (
              <span className="@min-[36rem]/keepsakes:hidden">
                <PassHint />
              </span>
            )}
          </div>
          <Table
            aria-label={`${name} · ${m.neighbor_keepsakes()} · ${currency.name}`}
            className={styles.table}
            data-entry-list=""
          >
            <TableHeader className="@max-[36rem]/keepsakes:sr-only">
              <TableRow>
                <TableHead scope="col" className="w-[16%]">
                  {m.tier_label()}
                </TableHead>
                {hasPass ? (
                  <>
                    <TableHead scope="col" className="w-[16%] text-end">
                      {m.first_cost()}
                    </TableHead>
                    <TableHead scope="col">{m.standard_keepsakes()}</TableHead>
                    <TableHead scope="col">
                      {m.pass_keepsakes()}
                      <span className="@max-[36rem]/keepsakes:hidden">
                        <PassHint />
                      </span>
                    </TableHead>
                  </>
                ) : (
                  <>
                    <TableHead scope="col">{m.keepsakes()}</TableHead>
                    <TableHead scope="col" className="w-[20%] text-end">
                      {m.first_redemption()}
                    </TableHead>
                    <TableHead scope="col" className="w-[20%] text-end">
                      {m.redeem_again()}
                    </TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tiers.map((tier) => (
                <TierRow key={tier.rank} tier={tier} hasPass={hasPass} hash={hash} name={name} />
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
