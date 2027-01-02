import { useRef } from "react";
import { m } from "@/paraglide/messages.js";
import { ScrollButton } from "@/ui/components/scroll-button";
import { scrollBehavior, useScrollEdges } from "@/ui/hooks/use-scroll-edges";
import {
  fitTableColumns,
  maxFirstColumnPercent,
  resizedTableOffset,
  tableScrollTarget,
} from "./table-geometry";
import { scrollViewport } from "./use-scroll-geometry";
import styles from "./table.module.css";

type TableColumns = readonly { width: number }[];

export function initialTableScript(columns: TableColumns) {
  const [first, ...widths] = columns.map(({ width }) => width);
  return `(() => {
    const region = document.currentScript.parentElement;
    const controls = region.querySelector("[data-table-controls]");
    const width = controls.clientWidth;
    const inset = controls.lastElementChild.clientWidth;
    const available = width - Math.min(${first}, width * ${maxFirstColumnPercent} / 100);
    const cells = region.querySelector("thead").rows[0].cells;
    const visible = ${JSON.stringify(widths)}.map((size, i) => cells[i + 1]?.offsetWidth === 0 ? 0 : size);
    const fitted = (${fitTableColumns.toString()})(visible, available, inset);
    if (!fitted.length) return;
    fitted.forEach((size, index) => region.style.setProperty("--table-col-" + (index + 1), size + "px"));
    if (region.querySelector("table").offsetWidth > width + 1) {
      region.dataset.scrollRight = "";
      region.style.setProperty("--table-heading-height", region.querySelector("th").offsetHeight + "px");
    }
  })();`;
}

function tableArea(controls: HTMLDivElement, columns: TableColumns) {
  const container = controls.parentElement;
  const table = container?.querySelector("table");
  const first = table?.tHead?.rows[0]?.cells[0];
  const viewport = scrollViewport(controls);
  if (!container || !table || !first || !viewport) return;
  const [preferredFirst, ...widths] = columns.map(({ width }) => width);
  const edge = controls.lastElementChild;
  let previousWidth = 0;
  let previousVisible: number[] = [];
  let previousInset = 0;
  let previousColumns: number[] = [];
  return {
    axis: "x" as const,
    container,
    viewport,
    observe: [controls, table, first, ...(edge ? [edge] : [])],
    measure() {
      const width = controls.clientWidth;
      const inset = edge?.clientWidth ?? 0;
      const visible = widths.map((size, i) =>
        table.tHead?.rows[0]?.cells[i + 1]?.offsetWidth === 0 ? 0 : size,
      );
      if (
        width !== previousWidth ||
        inset !== previousInset ||
        visible.some((size, i) => size !== previousVisible[i])
      ) {
        const available = width - Math.min(preferredFirst, (width * maxFirstColumnPercent) / 100);
        const fitted = fitTableColumns(visible, available, inset);
        const left = viewport.scrollLeft;
        const atEnd = left + Math.max(width, previousWidth) >= table.offsetWidth - 1;
        widths.forEach((_, index) => {
          const size = fitted.length ? `${fitted[index]}px` : "";
          container.style.setProperty(`--table-col-${index + 1}`, size);
        });
        if (previousColumns.length && left > 1) {
          viewport.scrollLeft = resizedTableOffset(
            previousColumns,
            fitted,
            left,
            available,
            inset,
            atEnd,
          );
        }
        previousVisible = visible;
        previousWidth = width;
        previousInset = inset;
        previousColumns = fitted;
      }
      container.style.setProperty("--table-viewport-height", viewport.clientHeight + "px");
      container.style.setProperty("--table-first-width", first.offsetWidth + "px");
      container.style.setProperty("--table-heading-height", first.offsetHeight + "px");
      return table.offsetWidth - controls.offsetWidth;
    },
  };
}

export function TableScrollControls({ columns }: { columns: TableColumns }) {
  const group = useRef<HTMLDivElement>(null);
  useScrollEdges(group, (controls) => tableArea(controls, columns));

  function scrollColumns(direction: 1 | -1) {
    const controls = group.current;
    const table = controls?.parentElement?.querySelector("table");
    const viewport = scrollViewport(controls);
    if (!controls || !table?.tHead || !viewport) return;
    const widths = Array.from(
      table.tHead.querySelectorAll("th"),
      (heading) => heading.getBoundingClientRect().width,
    ).filter(Boolean);
    const edge = controls.lastElementChild?.getBoundingClientRect().width ?? 0;
    viewport.scrollTo({
      left: tableScrollTarget(widths, controls.clientWidth, viewport.scrollLeft, direction, edge),
      behavior: scrollBehavior(),
    });
  }

  return (
    <>
      <div ref={group} data-table-controls="" className={styles.controls}>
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
      <div className={styles.mask} aria-hidden="true" />
    </>
  );
}
