import { useLayoutEffect, useRef, useState } from "react";

export function scrollViewport(element: Element | null) {
  return element?.closest<HTMLDivElement>("[data-scroll-restoration-id]");
}

export function useScrollGeometry<T extends HTMLElement>(
  viewport: (element: T) => HTMLDivElement | null | undefined = scrollViewport,
) {
  const container = useRef<T>(null);
  const [geometry, setGeometry] = useState<{
    width: number;
    rowHeight: number;
    remSize: number;
    scrollMargin: number;
    scrollElement: HTMLDivElement;
  } | null>(null);

  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    let observed: HTMLDivElement | null | undefined;
    const measure = () => {
      const scrollElement = viewport(element);
      if (!scrollElement) return;
      if (observed !== scrollElement) {
        if (observed) observer.unobserve(observed);
        observer.observe(scrollElement);
        observed = scrollElement;
      }
      const rect = element.getBoundingClientRect();
      const remSize = Number.parseFloat(
        getComputedStyle(element.ownerDocument.documentElement).fontSize,
      );
      const rowHeight =
        Number(getComputedStyle(element).getPropertyValue("--virtual-row-rem")) * remSize;
      const scrollMargin =
        rect.top -
        scrollElement.getBoundingClientRect().top -
        scrollElement.clientTop +
        scrollElement.scrollTop;
      setGeometry((previous) =>
        previous?.width === rect.width &&
        previous.rowHeight === rowHeight &&
        previous.remSize === remSize &&
        previous.scrollMargin === scrollMargin &&
        previous.scrollElement === scrollElement
          ? previous
          : { width: rect.width, rowHeight, remSize, scrollMargin, scrollElement },
      );
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(element);
    if (element.parentElement) observer.observe(element.parentElement);
    // 矮屏弹窗在列表滚动与整窗滚动之间切换，表格自身的宽高可能不变。
    if (viewport !== scrollViewport) window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [viewport]);

  return { container, geometry };
}
