import { useLayoutEffect, useRef, type ReactElement } from "react";
import { m } from "@/paraglide/messages.js";
import { scrollBehavior, useScrollEdges } from "../hooks/use-scroll-edges";
import { stripRevealTarget, stripScrollTarget } from "../lib/scroll-strip";
import { cn } from "../lib/utils";
import { ScrollButton } from "./scroll-button";

function bounds(viewport: HTMLElement) {
  return {
    width: viewport.clientWidth,
    limit: viewport.scrollWidth - viewport.clientWidth,
    offset: viewport.scrollLeft,
    inset: Number.parseFloat(getComputedStyle(viewport).scrollPaddingLeft),
  };
}

function itemBounds(item: Element) {
  const { offsetLeft, offsetWidth } = item as HTMLElement;
  return { start: offsetLeft, end: offsetLeft + offsetWidth };
}

function reveal(viewport: HTMLElement, item: Element | null) {
  if (!item || viewport.scrollWidth <= viewport.clientWidth) return;
  const entry = item.closest("[data-scroll-viewport] > * > *") ?? item;
  viewport.scrollLeft = stripRevealTarget(itemBounds(entry), bounds(viewport));
}

function revealCurrent(viewport: HTMLElement) {
  const item =
    viewport.querySelector(":focus-visible") ??
    viewport.querySelector('[aria-selected="true"], [aria-pressed="true"], [aria-current="page"]');
  reveal(viewport, item);
}

function stripArea(viewport: HTMLDivElement) {
  const container = viewport.parentElement;
  const list = viewport.firstElementChild;
  if (!container || !list || list.hasAttribute("data-vertical")) return;
  return {
    axis: "x" as const,
    viewport,
    container,
    focusTarget: viewport,
    observe: [list],
    measure() {
      revealCurrent(viewport);
      return viewport.scrollWidth - viewport.clientWidth;
    },
  };
}

export function ScrollStrip({
  className,
  label,
  tabIndex,
  children,
}: {
  className?: string;
  label?: string;
  tabIndex?: 0;
  children: ReactElement;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  useScrollEdges(viewport, stripArea);
  useLayoutEffect(() => {
    const element = viewport.current;
    const list = element?.firstElementChild;
    if (!element || !list || list.hasAttribute("data-vertical")) return;
    const changes = new MutationObserver(() => revealCurrent(element));
    changes.observe(list, {
      childList: true,
      subtree: true,
      attributeFilter: ["aria-selected", "aria-pressed", "aria-current"],
    });
    return () => changes.disconnect();
  }, []);

  function scrollPage(direction: 1 | -1) {
    const element = viewport.current;
    const list = element?.firstElementChild;
    if (!element || !list) return;
    element.scrollTo({
      left: stripScrollTarget(Array.from(list.children, itemBounds), bounds(element), direction),
      behavior: scrollBehavior(),
    });
  }

  const prefix = label ? `${label} · ` : "";
  return (
    <div className={cn("scroll-strip", className)} data-slot="scroll-strip">
      <ScrollButton
        direction="left"
        label={prefix + m.scroll_left()}
        onClick={() => scrollPage(-1)}
      />
      <div
        ref={viewport}
        data-scroll-viewport=""
        role={tabIndex === 0 ? "region" : undefined}
        aria-label={tabIndex === 0 ? label : undefined}
        tabIndex={tabIndex ?? -1}
        onFocus={({ currentTarget, target }) => {
          if (target !== currentTarget && target.matches(":focus-visible")) {
            reveal(currentTarget, target);
          }
        }}
        onClick={({ currentTarget, target }) => {
          if (target instanceof Element)
            reveal(currentTarget, target.closest('[role="tab"], [aria-pressed]'));
        }}
      >
        {children}
      </div>
      <ScrollButton
        direction="right"
        label={prefix + m.scroll_right()}
        onClick={() => scrollPage(1)}
      />
    </div>
  );
}
