import { useLayoutEffect, useRef, useState } from "react";

export function useScrollGeometry<T extends HTMLElement>() {
  const container = useRef<T>(null);
  const [geometry, setGeometry] = useState<{
    width: number;
    remSize: number;
    scrollMargin: number;
    scrollElement: HTMLDivElement;
  } | null>(null);

  useLayoutEffect(() => {
    const element = container.current;
    const scrollElement = element?.closest<HTMLDivElement>("[data-scroll-restoration-id]");
    if (!element || !scrollElement) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const remSize = Number.parseFloat(
        getComputedStyle(element.ownerDocument.documentElement).fontSize,
      );
      const scrollMargin =
        rect.top -
        scrollElement.getBoundingClientRect().top -
        scrollElement.clientTop +
        scrollElement.scrollTop;
      setGeometry((previous) =>
        previous?.width === rect.width &&
        previous.remSize === remSize &&
        previous.scrollMargin === scrollMargin &&
        previous.scrollElement === scrollElement
          ? previous
          : { width: rect.width, remSize, scrollMargin, scrollElement },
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
