import type { ReactNode } from "react";
import { HintTooltip } from "@/ui/components/tooltip";

export type QuoteTooltipDetails = {
  label: string;
  lines: readonly ReactNode[];
  side?: "top" | "bottom";
};

export function QuoteTooltip({
  label,
  lines,
  side,
  children,
}: QuoteTooltipDetails & { children: ReactNode }) {
  return (
    <HintTooltip
      label={label}
      side={side}
      content={
        <span className="grid gap-1">
          {lines.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </span>
      }
    >
      {children}
    </HintTooltip>
  );
}
