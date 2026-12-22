import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { tableScrollTarget } from "./table-geometry";
import { scrollViewport } from "./use-scroll-geometry";

export function TableScrollControls() {
  const group = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const controls = group.current;
    const region = controls?.parentElement;
    const table = region?.querySelector("table");
    const first = table?.tHead?.rows[0]?.cells[0];
    const viewport = scrollViewport(controls);
    if (!controls || !region || !table || !first || !viewport) return;
    let limit = 0;
    let previousLeft = false;
    let previousRight = false;
    const update = () => {
      const left = viewport.scrollLeft > 1;
      const right = limit - viewport.scrollLeft > 1;
      if (left === previousLeft && right === previousRight) return;
      previousLeft = left;
      previousRight = right;
      const focused = controls.querySelector(":focus-visible")?.parentElement?.dataset.tableScroll;
      if ((focused === "left" && !left) || (focused === "right" && !right)) {
        region.focus({ preventScroll: true });
      }
      region.toggleAttribute("data-scroll-left", left);
      region.toggleAttribute("data-scroll-right", right);
    };
    const measure = () => {
      limit = table.offsetWidth - controls.offsetWidth;
      region.toggleAttribute("data-horizontal-scroll", limit > 1);
      region.style.setProperty("--table-viewport-height", viewport.clientHeight + "px");
      region.style.setProperty("--table-first-width", first.offsetWidth + "px");
      region.style.setProperty("--table-heading-height", first.offsetHeight + "px");
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(controls);
    observer.observe(table);
    observer.observe(first);
    measure();
    viewport.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  function scrollColumns(direction: 1 | -1) {
    const controls = group.current;
    const table = controls?.parentElement?.querySelector("table");
    const viewport = scrollViewport(controls);
    if (!controls || !table?.tHead || !viewport) return;
    const widths = Array.from(
      table.tHead.querySelectorAll("th"),
      (heading) => heading.getBoundingClientRect().width,
    );
    const edge = controls.lastElementChild?.getBoundingClientRect().width ?? 0;
    viewport.scrollTo({
      left: tableScrollTarget(widths, controls.clientWidth, viewport.scrollLeft, direction, edge),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div ref={group} className="table-scroll-controls">
      <span data-table-scroll="left">
        <Button
          iconOnly
          size="sm"
          aria-label={m.table_scroll_left()}
          title={m.table_scroll_left()}
          onClick={() => scrollColumns(-1)}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" strokeWidth={2.5} />
        </Button>
      </span>
      <span data-table-scroll="right">
        <Button
          iconOnly
          size="sm"
          aria-label={m.table_scroll_right()}
          title={m.table_scroll_right()}
          onClick={() => scrollColumns(1)}
        >
          <ChevronRightIcon aria-hidden="true" className="size-5" strokeWidth={2.5} />
        </Button>
      </span>
    </div>
  );
}
