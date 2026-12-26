import { useLayoutEffect, type RefObject } from "react";

interface ScrollArea {
  axis: "x" | "y";
  viewport: HTMLElement;
  container?: HTMLElement;
  focusTarget?: HTMLElement;
  observe: Element[];
  measure: () => number;
}

export function useScrollEdges<T extends HTMLElement>(
  ref: RefObject<T | null>,
  resolve: (element: T) => ScrollArea | undefined,
) {
  useLayoutEffect(() => {
    const element = ref.current;
    const area = element && resolve(element);
    if (!element || !area) return;
    const { axis, viewport, container = element, observe, measure } = area;
    const [start, end] = axis === "x" ? ["left", "right"] : ["up", "down"];
    let limit = 0;
    let previousStart: boolean | undefined;
    let previousEnd: boolean | undefined;
    const update = () => {
      const offset = axis === "x" ? viewport.scrollLeft : viewport.scrollTop;
      const before = limit > 1 && offset > 1;
      const after = limit > 1 && limit - offset > 1;
      if (before === previousStart && after === previousEnd) return;
      previousStart = before;
      previousEnd = after;
      const focused =
        container.ownerDocument.activeElement?.closest<HTMLElement>("[data-scroll-edge]");
      const direction = focused && container.contains(focused) && focused.dataset.scrollEdge;
      if ((direction === start && !before) || (direction === end && !after)) {
        (area.focusTarget ?? container).focus({ preventScroll: true });
      }
      container.toggleAttribute(`data-scroll-${start}`, before);
      container.toggleAttribute(`data-scroll-${end}`, after);
    };
    const resize = () => {
      limit = measure();
      update();
    };
    // 表格测量会回写列宽，等本轮尺寸通知结束后再统一更新，避免触发观察循环。
    let pending: number | undefined;
    const observer = new ResizeObserver(() => {
      if (pending !== undefined) return;
      pending = requestAnimationFrame(() => {
        pending = undefined;
        resize();
      });
    });
    observer.observe(viewport);
    for (const target of observe) observer.observe(target);
    resize();
    viewport.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      if (pending !== undefined) cancelAnimationFrame(pending);
      viewport.removeEventListener("scroll", update);
    };
  }, [ref, resolve]);
}

export function scrollBehavior() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}
