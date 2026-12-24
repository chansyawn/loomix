import { ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { cn } from "@/ui/lib/utils";

export function DetailSequence({
  label,
  steps,
  large = false,
}: {
  label: string;
  steps: readonly { key: string | number; content: ReactNode }[];
  large?: boolean;
}) {
  return (
    <ScrollStrip label={label} className="-mx-1" tabIndex={large ? 0 : undefined}>
      <ol aria-label={label} className={cn("gap-6", large && "min-w-full justify-center")}>
        {steps.map(({ key, content }, index) => (
          <li
            key={key}
            className={cn(
              "relative min-w-0",
              large ? "w-28 max-w-56 grow @sm:w-44" : "w-22 @sm:w-24",
            )}
          >
            {index > 0 && (
              <ArrowRightIcon
                aria-hidden="true"
                className={cn(
                  "absolute -inset-s-3 size-4 -translate-1/2 text-muted-foreground",
                  large ? "top-14 @sm:top-18" : "top-11",
                )}
              />
            )}
            {content}
          </li>
        ))}
      </ol>
    </ScrollStrip>
  );
}
