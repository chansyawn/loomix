import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/ui/lib/utils";
import styles from "./layout.module.css";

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
        aside && styles.aside,
        sticky && styles.sticky,
      )}
    >
      <div
        ref={headingRef}
        id={toolbarId}
        className={cn("flex min-w-0 flex-wrap items-center gap-2", styles.heading)}
      >
        {heading}
        {actions?.(scrollToHeading)}
      </div>
      <div id={contentId} className={cn("min-w-0", styles.body)}>
        {children}
      </div>
    </div>
  );
}
