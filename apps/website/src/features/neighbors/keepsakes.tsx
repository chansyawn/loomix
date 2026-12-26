import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { RewardLink } from "@/features/entry-relations/reward-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { keepsakeAnchor } from "@/features/seasons/search";
import { Money } from "@/features/shops/price-values";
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
            <RewardLink {...row.cost} layout="inline" />
          </>
        )}
      </div>
      {row.repeatCost && (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="text-muted-foreground">{m.redeem_again()}</span>
          <RewardLink {...row.repeatCost} layout="inline" />
        </div>
      )}
    </div>
  );
}

type Payment = { itemId: number; neighborId: number };
type KeepsakeGroup = {
  name: string;
  entries: KeepsakeRow[];
  payment?: Payment;
  toolbar?: ReactNode;
};

export function KeepsakePassHint({ label }: { label: string }) {
  return <HintTooltip label={label} content={m.pass_tier_hint({ pass: m.travel_pass() })} />;
}

export function KeepsakeCost({
  item,
  quantity,
  current,
}: KeepsakeRow["cost"] & { current?: number }) {
  if (item.id === current) return <span className="tabular-nums">{quantity}</span>;
  const destination = relatedItemLocation(item);
  const value = <Money currency={item} amount={quantity} />;
  if (!destination) return value;
  return (
    <EntryLink
      {...destination}
      className="inline-flex min-h-6 items-center rounded-sm link-label focus-visible:control-focus"
    >
      {value}
    </EntryLink>
  );
}

function Prize({
  entry,
  hasPass,
  ownCost,
  target,
  current,
}: {
  entry?: KeepsakeRow;
  hasPass: boolean;
  ownCost?: boolean;
  target?: string;
  current?: number;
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
            layout="inline"
          />
          {ownCost && (
            <span className={styles.note}>
              {m.first_cost()} <KeepsakeCost {...cost} current={current} />
            </span>
          )}
          {hasPass && repeatCost && (
            <span className={styles.note}>
              {m.repeat_short()} <KeepsakeCost {...repeatCost} current={current} />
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
  payment,
}: {
  tier: KeepsakeTier;
  hasPass: boolean;
  hash: string;
  name: string;
  payment?: Payment;
}) {
  const rankLabel = m.reward_tier({ rank });
  const main = (
    <Prize
      entry={standard}
      current={payment?.itemId}
      hasPass={hasPass}
      target={standard && hash === keepsakeAnchor(standard.id) ? name : undefined}
    />
  );
  return (
    <TableRow data-anchor-context="">
      <TableHead scope="row">
        <div className="flex flex-wrap items-center gap-1.5 @min-[36rem]/keepsakes:w-max">
          {payment ? (
            <EntryLink
              {...keepsakeLocation(payment.neighborId, (standard ?? pass)!.id)}
              className="inline-link"
            >
              {rankLabel}
            </EntryLink>
          ) : (
            <span>{rankLabel}</span>
          )}
          {!standard && <Badge>{m.keepsake_pass_only()}</Badge>}
        </div>
      </TableHead>
      {!hasPass && main}
      <TableCell className={styles.first}>
        <KeepsakeCost {...first} current={payment?.itemId} />
      </TableCell>
      {hasPass ? (
        <>
          {main}
          <Prize
            entry={pass}
            hasPass
            current={payment?.itemId}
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
              <KeepsakeCost {...standard.repeatCost} current={payment?.itemId} />
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
      )}
    </TableRow>
  );
}

export function Keepsakes({ entries, name, payment, toolbar }: KeepsakeGroup) {
  const hash = useAnchorHash();
  return (
    <div className="@container/keepsakes grid min-w-0 gap-4">
      {keepsakeTiers(entries).map(({ currency, tiers, hasPass }, index) => (
        <div key={currency.id} className="min-w-0 space-y-2">
          {(hasPass || (index === 0 && toolbar)) && (
            <div
              className={cn(
                "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5",
                (index > 0 || !toolbar) && "@min-[36rem]/keepsakes:hidden",
              )}
            >
              {index === 0 && toolbar}
              {hasPass && (
                <div className="ms-auto type-body text-muted-foreground @min-[36rem]/keepsakes:hidden">
                  <KeepsakePassHint label={m.pass_guide()} />
                </div>
              )}
            </div>
          )}
          <Table
            aria-label={`${name} · ${m.neighbor_keepsakes()} · ${currency.name}`}
            className={cn(styles.table, !hasPass && "table-fixed")}
          >
            <TableHeader className="@max-[36rem]/keepsakes:sr-only">
              <TableRow>
                <TableHead scope="col" className="w-[16%]">
                  {m.tier_label()}
                </TableHead>
                {hasPass ? (
                  <>
                    <TableHead scope="col" className="w-[14%] text-end">
                      {m.first_cost()}
                    </TableHead>
                    <TableHead scope="col">{m.standard_keepsakes()}</TableHead>
                    <TableHead scope="col">
                      <span className="@min-[36rem]/keepsakes:hidden">{m.pass_keepsakes()}</span>
                      <span className="@max-[36rem]/keepsakes:hidden">
                        <KeepsakePassHint label={m.pass_keepsakes()} />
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
                <TierRow
                  key={tier.rank}
                  tier={tier}
                  hasPass={hasPass}
                  hash={hash}
                  name={name}
                  payment={payment}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
