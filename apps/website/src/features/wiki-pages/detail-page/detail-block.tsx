import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

export function DetailBlock({
  contentId,
  toolbarId,
  aside = false,
  heading,
  actions,
  children,
}: {
  contentId?: string;
  toolbarId?: string;
  aside?: boolean;
  heading?: ReactNode;
  actions?: (scrollToHeading: () => void) => ReactNode;
  children: ReactNode;
}) {
  const blockRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const sticky = Boolean(actions);

  useLayoutEffect(() => {
    const block = blockRef.current;
    const header = headingRef.current;
    if (!sticky || !block || !header) return;
    const measure = () =>
      block.style.setProperty("--detail-heading-height", `${header.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, [sticky]);

  function scrollToHeading() {
    const block = blockRef.current;
    const header = headingRef.current;
    if (block && header && block.getBoundingClientRect().top < header.getBoundingClientRect().top)
      block.scrollIntoView({ block: "start" });
  }

  return (
    <div
      ref={blockRef}
      className={cn(
        "@container grid min-w-0 items-start gap-3",
        aside && "@xl/detail-content:grid-cols-[11rem_minmax(0,1fr)] @xl/detail-content:gap-4",
      )}
    >
      <div
        ref={headingRef}
        id={toolbarId}
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-2",
          sticky && "top-0 z-10 -my-1 bg-background py-2 [@media(min-height:32rem)]:sticky",
          aside && "@xl/detail-content:my-0 @xl/detail-content:py-0",
        )}
      >
        {heading}
        {actions?.(scrollToHeading)}
      </div>
      <div
        id={contentId}
        className={cn(
          aside && "@xl/detail-content:[--detail-heading-height:0px]",
          "min-w-0",
          sticky &&
            "[&_:is(a,button,input)]:scroll-mt-[calc(var(--detail-anchor-offset,0px)+0.25rem)] [@media(min-height:32rem)]:[--detail-anchor-offset:var(--detail-heading-height,0px)]",
        )}
      >
        {children}
      </div>
    </div>
  );
}
