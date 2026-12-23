import { useLayoutEffect, useRef, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { ScrollButton } from "@/ui/components/scroll-button";
import { scrollBehavior, useScrollEdges } from "@/ui/hooks/use-scroll-edges";
import { cn } from "@/ui/lib/utils";

const selectedItem = '[aria-current="page"], [aria-pressed="true"]';

function revealMenuItem(menu: HTMLElement, item: Element | null) {
  if (!item || item.closest("[data-scroll-edge]")) return;
  const bounds = menu.getBoundingClientRect();
  const entry = item.getBoundingClientRect();
  const inset = Math.min(
    Number.parseFloat(getComputedStyle(menu).scrollPaddingTop),
    Math.max(0, (bounds.height - entry.height) / 2),
  );
  const top = entry.top - bounds.top - inset;
  const bottom = entry.bottom - bounds.bottom + inset;
  if (top < 0 || bottom > 0) menu.scrollTop += top < 0 ? top : bottom;
}

function menuArea(viewport: HTMLDivElement) {
  return {
    axis: "y" as const,
    viewport,
    observe: [viewport.firstElementChild!],
    measure() {
      revealMenuItem(
        viewport,
        viewport.querySelector(":focus-visible") ?? viewport.querySelector(selectedItem),
      );
      return viewport.scrollHeight - viewport.clientHeight;
    },
  };
}

export function ScrollableMenu({
  activeValue,
  arrows = false,
  label,
  className,
  children,
  ...props
}: {
  activeValue?: string | number;
  arrows?: boolean;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  useScrollEdges(menu, menuArea);
  useLayoutEffect(() => {
    const viewport = menu.current;
    if (viewport) revealMenuItem(viewport, viewport.querySelector(selectedItem));
  }, [activeValue]);

  function scrollPage(direction: 1 | -1) {
    const viewport = menu.current;
    if (viewport) {
      viewport.scrollBy({
        top: direction * viewport.clientHeight * 0.5,
        behavior: scrollBehavior(),
      });
    }
  }

  const content = <div className="flex shrink-0 flex-col gap-3 py-1">{children}</div>;
  return (
    <div
      {...props}
      ref={menu}
      tabIndex={-1}
      role="region"
      aria-label={label}
      className={cn(
        "flex min-h-0 flex-col rounded-lg focus-visible:control-focus-inset",
        arrows ? "scroll-menu" : "scroll-py-1 overflow-x-hidden overflow-y-auto",
        className,
      )}
      onFocus={({ currentTarget, target }) => {
        if (target !== currentTarget && target.matches(":focus-visible")) {
          revealMenuItem(currentTarget, target);
        }
      }}
    >
      {arrows ? (
        <div className="grid shrink-0 grid-cols-1 *:col-start-1 *:row-start-1">
          <ScrollButton
            direction="up"
            label={m.sidebar_scroll_up()}
            onClick={() => scrollPage(-1)}
          />
          {content}
          <ScrollButton
            direction="down"
            label={m.sidebar_scroll_down()}
            onClick={() => scrollPage(1)}
          />
        </div>
      ) : (
        content
      )}
    </div>
  );
}
