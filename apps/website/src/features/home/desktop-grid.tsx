import { Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { widgets } from "./desktop-items";
import { desktopLayouts, layoutTiles } from "./desktop-layout";
import styles from "./desktop-grid.module.css";

export function DesktopGrid() {
  const breakpoints = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<(typeof desktopLayouts)[number]>(desktopLayouts[0]);
  useLayoutEffect(() => {
    const element = breakpoints.current;
    if (!element) return;
    const updateLayout = () => {
      const active = Array.from(element.children).filter(
        (marker) => marker.getClientRects().length,
      );
      setLayout(desktopLayouts[active.length - 1] ?? desktopLayouts[0]);
    };
    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="@container/home relative">
      <div
        ref={breakpoints}
        aria-hidden="true"
        className="pointer-events-none invisible absolute flex w-max"
      >
        {desktopLayouts.map((item) => (
          <span key={item.columns} className={`size-px ${item.visibility}`} />
        ))}
      </div>
      <div
        className={styles.desktop}
        style={
          {
            "--columns": layout.columns,
            "--row-height": layout.rowHeight,
            "--art-size": layout.artSize,
          } as CSSProperties
        }
      >
        {layoutTiles(layout).map((item) =>
          "id" in item ? (
            <div
              key={item.id}
              className={styles.widget}
              style={{
                gridColumn:
                  item.placement === "right" ? `span ${item.columns} / -1` : `span ${item.columns}`,
                gridRow: item.placement === "right" ? `1 / span ${item.rows}` : `span ${item.rows}`,
              }}
            >
              <Suspense
                fallback={
                  <div className="h-full animate-pulse rounded-2xl bg-muted" aria-label="加载中" />
                }
              >
                {widgets[item.id].render(item.family)}
              </Suspense>
            </div>
          ) : (
            <Link key={item.to} to={item.to} search={{}} preload={false} className={styles.app}>
              <span className={styles.art}>
                {item.artwork ? (
                  <img src={item.artwork} alt="" />
                ) : (
                  <item.icon aria-hidden="true" />
                )}
              </span>
              <span>{item.title}</span>
            </Link>
          ),
        )}
      </div>
    </div>
  );
}
