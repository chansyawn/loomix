import { Link } from "@tanstack/react-router";
import type { Temporal } from "temporal-polyfill";
import { m } from "@/paraglide/messages.js";
import { desktopApps } from "./desktop-items";
import { AppIcon } from "@/features/site-shell/app-icon";
import { NeighborBirthdays } from "./neighbor-birthdays";
import styles from "./home.module.css";

export function DesktopGrid({ today }: { today: Temporal.PlainDate }) {
  return (
    <nav aria-label={m.navigation()} className={styles.desktop}>
      {desktopApps().map((item) => (
        <Link
          key={item.to}
          to={item.to}
          search={{}}
          preload={false}
          className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl text-center type-name text-balance wrap-anywhere hyphens-auto focus-visible:control-focus @max-[30rem]/home:text-xs"
        >
          {item.artwork ? (
            <AppIcon
              artwork={item.artwork}
              className="size-14 border-2 shadow-paper group-pressed:shadow-none motion-safe:transition-[translate,box-shadow] motion-safe:group-hover:translate-y-[-3px] motion-safe:group-pressed:translate-y-px @sm/home:size-16 @lg/home:size-18 @2xl/home:size-20 @min-[43rem]/home:size-[clamp(4rem,8.5cqi,5rem)]"
            />
          ) : (
            <item.icon aria-hidden="true" />
          )}
          <span className="max-w-full link-label">{item.title}</span>
        </Link>
      ))}
      <NeighborBirthdays today={today} />
    </nav>
  );
}
