import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { linkPressProps } from "@/features/entry-relations/links";
import { cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { desktopApps } from "./desktop-items";
import styles from "./home.module.css";

export function DesktopGrid() {
  return (
    <nav aria-label={m.navigation()} className={`@container/desktop ${styles.desktop}`}>
      {desktopApps().map((item) => (
        <Link
          key={item.to}
          to={item.to}
          search={{}}
          preload={false}
          {...linkPressProps}
          className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl text-center font-heading text-xs font-semibold text-balance wrap-anywhere hyphens-auto outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring @min-[30rem]/desktop:text-sm"
        >
          <span
            className={`${styles.art} size-14 shadow-paper group-pressed:shadow-none motion-safe:transition-[translate,box-shadow] motion-safe:group-hover:translate-y-[-3px] motion-safe:group-pressed:translate-y-px @sm/desktop:size-16 @lg/desktop:size-18 @2xl/desktop:size-20`}
          >
            {item.artwork ? (
              <img src={item.artwork} alt="" className="size-full object-contain" />
            ) : (
              <item.icon aria-hidden="true" />
            )}
          </span>
          <span className={`${cardTitle} max-w-full group-pressed:text-link`}>{item.title}</span>
        </Link>
      ))}
    </nav>
  );
}
