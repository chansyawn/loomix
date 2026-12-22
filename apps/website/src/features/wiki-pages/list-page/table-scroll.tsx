import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { createContext, use, useLayoutEffect, useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { tableScrollTarget } from "./table-geometry";

const TableViewport = createContext<{
  viewport: HTMLDivElement | null;
  setViewport: (element: HTMLDivElement | null) => void;
} | null>(null);

export function ListContent({ children }: { children: ReactNode }) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  return (
    <TableViewport value={{ viewport, setViewport }}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">{children}</div>
    </TableViewport>
  );
}

export function useTableViewport() {
  return use(TableViewport)?.setViewport;
}

function scrollColumns(viewport: HTMLDivElement, direction: 1 | -1) {
  const widths = Array.from(
    viewport.querySelectorAll("thead th"),
    (heading) => heading.getBoundingClientRect().width,
  );
  viewport.scrollTo({
    left: tableScrollTarget(widths, viewport.clientWidth, viewport.scrollLeft, direction),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

export function TableScrollControls() {
  const viewport = use(TableViewport)?.viewport;
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const table = viewport?.querySelector("table");
    const first = table?.querySelector("th");
    if (!viewport || !table || !first) return;
    let limit = 0;
    let previous: typeof edges | undefined;
    const update = () => {
      const { scrollLeft } = viewport;
      const left = scrollLeft > 1;
      const right = limit - scrollLeft > 1;
      if (previous?.left === left && previous.right === right) return;
      previous = { left, right };
      viewport.toggleAttribute("data-scroll-left", left);
      viewport.toggleAttribute("data-scroll-right", right);
      setEdges(previous);
    };
    const measure = () => {
      limit = viewport.scrollWidth - viewport.clientWidth;
      viewport.style.scrollPaddingInlineStart = first.offsetWidth + "px";
      viewport.style.scrollPaddingTop = first.offsetHeight + "px";
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(table);
    observer.observe(first);
    measure();
    viewport.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", update);
    };
  }, [viewport]);
  if (!viewport || (!edges.left && !edges.right)) return null;
  return (
    <div className="ms-auto flex shrink-0 gap-1">
      <Button
        iconOnly
        size="sm"
        disabled={!edges.left}
        aria-label={m.table_scroll_left()}
        title={m.table_scroll_left()}
        onClick={() => scrollColumns(viewport, -1)}
      >
        <ChevronLeftIcon aria-hidden="true" />
      </Button>
      <Button
        iconOnly
        size="sm"
        disabled={!edges.right}
        aria-label={m.table_scroll_right()}
        title={m.table_scroll_right()}
        onClick={() => scrollColumns(viewport, 1)}
      >
        <ChevronRightIcon aria-hidden="true" />
      </Button>
    </div>
  );
}
