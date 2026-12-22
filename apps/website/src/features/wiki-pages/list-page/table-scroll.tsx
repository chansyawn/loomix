import { useRef } from "react";
import { m } from "@/paraglide/messages.js";
import { ScrollButton } from "@/ui/components/scroll-button";
import { scrollBehavior, useScrollEdges } from "@/ui/hooks/use-scroll-edges";
import { tableScrollTarget } from "./table-geometry";
import { scrollViewport } from "./use-scroll-geometry";

function tableArea(controls: HTMLDivElement) {
  const container = controls.parentElement;
  const table = container?.querySelector("table");
  const first = table?.tHead?.rows[0]?.cells[0];
  const viewport = scrollViewport(controls);
  if (!container || !table || !first || !viewport) return;
  return {
    axis: "x" as const,
    container,
    viewport,
    observe: [controls, table, first],
    measure() {
      const limit = table.offsetWidth - controls.offsetWidth;
      container.toggleAttribute("data-horizontal-scroll", limit > 1);
      container.style.setProperty("--table-viewport-height", viewport.clientHeight + "px");
      container.style.setProperty("--table-first-width", first.offsetWidth + "px");
      container.style.setProperty("--table-heading-height", first.offsetHeight + "px");
      return limit;
    },
  };
}

export function TableScrollControls() {
  const group = useRef<HTMLDivElement>(null);
  useScrollEdges(group, tableArea);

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
      behavior: scrollBehavior(),
    });
  }

  return (
    <div ref={group} className="table-scroll-controls">
      <ScrollButton
        direction="left"
        label={m.table_scroll_left()}
        onClick={() => scrollColumns(-1)}
      />
      <ScrollButton
        direction="right"
        label={m.table_scroll_right()}
        onClick={() => scrollColumns(1)}
      />
    </div>
  );
}
