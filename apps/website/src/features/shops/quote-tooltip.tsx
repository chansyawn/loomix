import { useId, useState, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";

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
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        closeOnClick={false}
        onClick={() => setOpen(true)}
        variant="hint"
        className="inline-flex max-w-full items-center text-left"
      >
        {children}
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip" side={side} sideOffset={10}>
        <span className="grid gap-1">
          {lines.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
