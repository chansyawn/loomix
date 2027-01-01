import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { Input } from "@/ui/components/input";
import { Popover, PopoverContent, PopoverTitle } from "@/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { TableCell } from "@/ui/components/table";
import { cn } from "@/ui/lib/utils";
import { codeDeadline } from "./validity";
import styles from "./offers.module.css";

function CopyContact({
  kind,
  value,
  until,
}: {
  kind: "visitCode" | "uid";
  value: string;
  until: string;
}) {
  const isCode = kind === "visitCode";
  const label = isCode ? m.market_visit_code() : "UID";
  const valueClass = isCode ? "font-mono" : "tabular-nums";
  const button = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<"copied" | "manual">();
  const copied = status === "copied";
  const manual = status === "manual";
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setStatus(undefined), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    if (document.hidden || !(Date.now() < Date.parse(until))) return;
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  const Icon = copied ? CheckIcon : CopyIcon;
  return (
    <>
      <Tooltip disabled={manual}>
        <TooltipTrigger
          ref={button}
          type="button"
          className={styles.copy}
          data-touch-feedback=""
          data-copied={copied || undefined}
          aria-label={m.market_copy({ label })}
          closeOnClick={false}
          onClick={copy}
        >
          <bdi className={cn(styles.full, valueClass)}>{value}</bdi>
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
              <span>{label}</span> <bdi className={valueClass}>{value}</bdi>
            </>
          )}
        </TooltipContent>
      </Tooltip>
      {manual && (
        <Popover
          defaultOpen
          onOpenChange={(open) => {
            if (!open) setStatus(undefined);
          }}
        >
          <PopoverContent anchor={button} finalFocus={button} className="w-60">
            <PopoverTitle>{m.market_copy_error()}</PopoverTitle>
            <Input
              readOnly
              value={value}
              aria-label={label}
              variant={isCode ? "code" : "tabular"}
              className="select-all"
              onFocus={(event) => event.currentTarget.select()}
            />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

export function ContactCells({ offer, until }: { offer: MarketOffer; until: string }) {
  return (
    <>
      <TableCell>
        {offer.visitCode ? (
          <CopyContact
            key={offer.visitCode}
            kind="visitCode"
            value={offer.visitCode}
            until={codeDeadline(offer, until)}
          />
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <CopyContact kind="uid" value={offer.uid} until={until} />
      </TableCell>
    </>
  );
}
