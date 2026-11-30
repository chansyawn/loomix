import { Suspense, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { widgets } from "./desktop-items";
import { desktopLayouts, layoutForWidth, layoutTiles } from "./desktop-layout";
import styles from "./desktop-grid.module.css";

export function DesktopGrid() {
  const container = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<(typeof desktopLayouts)[number]>(desktopLayouts[0]);
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    setLayout(layoutForWidth(element.clientWidth));
    const observer = new ResizeObserver(([entry]) =>
      setLayout(layoutForWidth(entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={container}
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
            className="min-w-0"
            style={{ gridColumn: `span ${item.columns}`, gridRow: `span ${item.rows}` }}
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
              {item.artwork ? <img src={item.artwork} alt="" /> : <item.icon aria-hidden="true" />}
            </span>
            <span>{item.title}</span>
          </Link>
        ),
      )}
    </div>
  );
}
