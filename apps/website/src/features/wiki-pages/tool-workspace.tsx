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
import { cn } from "@/ui/lib/utils";

type WorkspaceLayout = "balanced" | "index";

function columns(layout: WorkspaceLayout) {
  return cn(
    "grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-3 @3xl/page:grid-rows-1 @3xl/page:gap-6",
    layout === "index"
      ? "@3xl/page:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]"
      : "@3xl/page:grid-cols-[minmax(0,5fr)_minmax(20rem,4fr)]",
  );
}

export function ToolWorkspace({
  title,
  layout = "balanced",
  summary,
  initialFocus,
  result,
  children,
}: {
  title: string;
  layout?: WorkspaceLayout;
  summary?: ReactNode;
  initialFocus?: "title" | "auto";
  result: ReactNode | ((closeResult: () => void) => ReactNode);
  children: ReactNode | ((showResult: () => void, compact: boolean) => ReactNode);
}) {
  const panel = useRef<HTMLElement>(null);
  const sheetTitle = useRef<HTMLSpanElement>(null);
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
      {typeof result === "function" ? result(() => setOpen(false)) : result}
    </div>
  );
  return (
    <div className={cn(columns(layout), !summary && "grid-rows-1")}>
      <div className="@container/tool -m-1 flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto p-1">
        {typeof children === "function"
          ? children(() => {
              if (compact) setOpen(true);
            }, compact)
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
      {(summary || typeof children === "function") && (
        <Sheet open={open} onOpenChange={setOpen}>
          {summary && (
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
          )}
          <SheetContent
            side="bottom"
            initialFocus={initialFocus === "title" ? sheetTitle : undefined}
            className={cn("max-h-[90dvh]", typeof children === "function" && "h-[90dvh]")}
          >
            <SheetHeader>
              <SheetTitle>
                <span
                  ref={sheetTitle}
                  tabIndex={initialFocus === "title" ? -1 : undefined}
                  className="rounded-sm focus-visible:control-focus"
                >
                  {title}
                </span>
              </SheetTitle>
            </SheetHeader>
            <SheetBody className="flex flex-col">{compact && details}</SheetBody>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

export function ToolWorkspaceLoading({ layout = "balanced" }: { layout?: WorkspaceLayout }) {
  return (
    <div aria-hidden="true" className={columns(layout)}>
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
