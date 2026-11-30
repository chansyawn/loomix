import { lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { desktopApps } from "./desktop-items";
import styles from "./desktop-grid.module.css";

const RecentActivity = lazy(async () => ({
  default: (await import("../events/recent-activity")).RecentActivity,
}));

export function DesktopGrid() {
  return (
    <div className="@container/home">
      <div className={styles.desktop}>
        {desktopApps.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            search={{}}
            preload={false}
            className={`${styles.app} flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-[1rem] text-[0.875rem] font-[550]`}
          >
            <span className={styles.art}>
              {item.artwork ? (
                <img src={item.artwork} alt="" className="size-full object-contain" />
              ) : (
                <item.icon aria-hidden="true" />
              )}
            </span>
            <span>{item.title}</span>
          </Link>
        ))}
        <div className={`${styles.activity} overflow-clip rounded-2xl`}>
          <Suspense
            fallback={<div className="h-full animate-pulse bg-muted" aria-label="加载中" />}
          >
            <RecentActivity />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
