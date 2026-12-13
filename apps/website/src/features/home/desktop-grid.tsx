import { m } from "@/paraglide/messages.js";
import { Suspense } from "react";
import { lazyRouteComponent, Link } from "@tanstack/react-router";
import { desktopApps } from "./desktop-items";
import styles from "./desktop-grid.module.css";

const RecentActivity = lazyRouteComponent(
  () => import("@/features/events/recent-activity"),
  "RecentActivity",
);

export function DesktopGrid() {
  return (
    <div className="@container/home">
      <div className={styles.desktop}>
        {desktopApps().map((item) => (
          <Link
            key={item.to}
            to={item.to}
            search={{}}
            preload={false}
            className={`${styles.app} flex min-w-0 flex-col items-center gap-1 rounded-[1rem] text-xs font-[550] md:text-sm`}
          >
            <span className={styles.art}>
              {item.artwork ? (
                <img src={item.artwork} alt="" className="size-full object-contain" />
              ) : (
                <item.icon aria-hidden="true" />
              )}
            </span>
            <span className="line-clamp-2 max-w-full text-center text-balance wrap-anywhere">
              {item.title}
            </span>
          </Link>
        ))}
        <div className={`${styles.activity} overflow-clip rounded-2xl`}>
          <Suspense
            fallback={<div className="h-full animate-pulse bg-card" aria-label={m.loading()} />}
          >
            <RecentActivity />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
