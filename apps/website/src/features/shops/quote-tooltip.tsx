import type { ReactNode } from "react";
import { HintTooltip } from "@/ui/components/tooltip";

export type QuoteTooltipDetails = {
  label: string;
  lines: readonly ReactNode[];
};

export function QuoteTooltip({
  label,
  lines,
  children,
}: QuoteTooltipDetails & { children: ReactNode }) {
  return (
    <HintTooltip
      label={label}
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
