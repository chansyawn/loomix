import { useLayoutEffect, useRef, useState } from "react";

export function scrollViewport(element: Element | null) {
  return element?.closest<HTMLDivElement>("[data-scroll-restoration-id]");
}

export function useScrollGeometry<T extends HTMLElement>() {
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
    const scrollElement = scrollViewport(element);
    if (!element || !scrollElement) return;
    const measure = () => {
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
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(scrollElement);
    if (element.parentElement) observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, []);

  return { container, geometry };
}
