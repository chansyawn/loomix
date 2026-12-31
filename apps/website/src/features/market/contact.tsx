import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { TableCell, TableRow } from "@/ui/components/table";
import { codeDeadline } from "./validity";
import styles from "./offers.module.css";

function CopyContact({
  label,
  value,
  until,
  code,
  onCopyResult,
}: {
  label: string;
  value: string;
  until: string;
  code?: boolean;
  onCopyResult: (success: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);
  async function copy() {
    if (document.hidden || !(Date.now() < Date.parse(until))) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopyResult(true);
    } catch {
      setCopied(false);
      onCopyResult(false);
    }
  }
  const Icon = copied ? CheckIcon : CopyIcon;
  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        className={styles.copy}
        data-code={code || undefined}
        data-copied={copied || undefined}
        aria-label={m.market_copy({ label })}
        closeOnClick={false}
        onClick={copy}
      >
        <bdi className={styles.full}>{value}</bdi>
        <span className={styles.compact}>{label}</span>
        <Icon aria-hidden className="size-3.5 shrink-0" />
        {copied && (
          <span className="sr-only" role="status">
            {m.market_copied()}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent role="tooltip">
        {copied ? (
          m.market_copied()
        ) : (
          <>
            <span>{label}</span> <bdi>{value}</bdi>
          </>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export function ContactCells({
  offer,
  until,
  onCopyResult,
}: {
  offer: MarketOffer;
  until: string;
  onCopyResult: (success: boolean) => void;
}) {
  return (
    <>
      <TableCell>
        {offer.visitCode ? (
          <CopyContact
            code
            label={m.market_visit_code()}
            value={offer.visitCode}
            until={codeDeadline(offer, until)}
            onCopyResult={onCopyResult}
          />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <CopyContact label="UID" value={offer.uid} until={until} onCopyResult={onCopyResult} />
      </TableCell>
    </>
  );
}

export function ContactDetails({
  offer,
  error,
  id,
}: {
  offer: MarketOffer;
  error: boolean;
  id: string;
}) {
  return (
    <TableRow data-details="" id={id}>
      <TableCell colSpan={4}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 type-caption">
          {error && (
            <span role="status" className="basis-full text-destructive">
              {m.market_copy_error()}
            </span>
          )}
          {offer.visitCode && (
            <span className="min-w-0">
              {m.market_visit_code()}{" "}
              <bdi className="font-mono wrap-anywhere select-all">{offer.visitCode}</bdi>
            </span>
          )}
          <span className="min-w-0">
            UID <bdi className="font-mono wrap-anywhere select-all">{offer.uid}</bdi>
          </span>
        </div>
      </TableCell>
    </TableRow>
  );
}
