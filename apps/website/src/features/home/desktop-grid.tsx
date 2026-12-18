import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { desktopApps } from "./desktop-items";
import styles from "./home.module.css";

export function DesktopGrid() {
  return (
    <nav aria-label={m.navigation()} className={styles.desktop}>
      {desktopApps().map((item) => (
        <Link
          key={item.to}
          to={item.to}
          search={{}}
          preload={false}
          className="group/app flex min-w-0 flex-col items-center gap-1.5 rounded-2xl text-center font-heading text-xs font-semibold text-balance wrap-anywhere outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring @min-[30rem]/home:text-sm"
        >
          <span
            className={`${styles.art} motion-safe:transition-transform motion-safe:group-hover/app:-translate-y-1 motion-safe:group-active/app:translate-y-0`}
          >
            {item.artwork ? (
              <img src={item.artwork} alt="" className="size-full object-contain" />
            ) : (
              <item.icon aria-hidden="true" />
            )}
          </span>
          <span className="max-w-full">{item.title}</span>
        </Link>
      ))}
    </nav>
  );
}
