import { ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { cn } from "@/ui/lib/utils";

export function DetailSequence({
  label,
  steps,
  large = false,
  ordered = true,
}: {
  label: string;
  steps: readonly { key: string | number; content: ReactNode }[];
  large?: boolean;
  ordered?: boolean;
}) {
  const List = ordered ? "ol" : "ul";
  const stepWidth = large
    ? "w-28 max-w-56 @sm:w-44"
    : cn("max-w-32", steps.length > 3 ? "w-24" : "w-19");
  return (
    <ScrollStrip label={label} className="-mx-1" tabIndex={large ? 0 : undefined}>
      <List aria-label={label} className={cn("min-w-full gap-6", large && "justify-center")}>
        {steps.map(({ key, content }, index) => (
          <li key={key} className={cn("relative min-w-0 grow", stepWidth)}>
            {ordered && index > 0 && (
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
      </List>
    </ScrollStrip>
  );
}
