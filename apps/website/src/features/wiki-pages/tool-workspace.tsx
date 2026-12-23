import { ChevronUpIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/components/sheet";
import { Item } from "@/ui/components/item";
import { Skeleton } from "@/ui/components/skeleton";

const columns =
  "grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-3 @3xl/page:grid-cols-[minmax(0,5fr)_minmax(20rem,4fr)] @3xl/page:grid-rows-1 @3xl/page:gap-6";

export function ToolWorkspace({
  title,
  summary,
  result,
  children,
}: {
  title: string;
  summary: ReactNode;
  result: ReactNode;
  children: ReactNode | ((showResult: () => void) => ReactNode);
}) {
  const panel = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const measure = () => {
      const hidden = getComputedStyle(element).display === "none";
      setCompact(hidden);
      if (!hidden) setOpen(false);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const details = (
    <div className="flex flex-none flex-col gap-4 [@media(min-height:32rem)]:min-h-0 [@media(min-height:32rem)]:flex-auto">
      {result}
    </div>
  );
  return (
    <div className={columns}>
      <div className="@container/tool -m-1 flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto p-1">
        {typeof children === "function"
          ? children(() => {
              if (compact) setOpen(true);
            })
          : children}
      </div>
      <section
        ref={panel}
        aria-label={title}
        className="hidden min-h-0 min-w-0 flex-col gap-4 overflow-y-auto card-panel @3xl/page:flex"
      >
        {!compact && (
          <>
            <h2 className="type-section wrap-anywhere">
              <span className="journal-marker">{title}</span>
            </h2>
            {details}
          </>
        )}
      </section>
      {summary && (
        <Sheet open={open} onOpenChange={setOpen}>
          <div className="min-w-0 card-surface @3xl/page:hidden">
            <SheetTrigger
              aria-label={title}
              render={
                <Item
                  size="xs"
                  className="min-w-0 flex-nowrap text-start"
                  render={<button type="button" />}
                />
              }
            >
              {summary}
              <ChevronUpIcon aria-hidden="true" className="size-4 shrink-0" />
            </SheetTrigger>
          </div>
          <SheetContent side="bottom" className="max-h-[90dvh]">
            <SheetHeader>
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            <SheetBody className="flex flex-col">{compact && details}</SheetBody>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function ToolWorkspaceLoading() {
  return (
    <div aria-hidden="true" className={columns}>
      <div className="grid content-start gap-3">
        <Skeleton className="h-8" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
      <Skeleton className="@max-3xl/page:h-16" />
    </div>
  );
}
