import { useId, useState, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";

export type QuoteTooltipDetails = {
  label: string;
  lines: readonly ReactNode[];
};

export function QuoteTooltip({
  label,
  lines,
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
        className="max-w-full text-left"
      >
        {children}
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip">
        <span className="grid gap-1">
          {lines.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
