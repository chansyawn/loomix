import { createLink } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import type { ComponentProps } from "react";
import type { GameServer } from "@/features/game-server/servers";
import { AppIcon } from "@/features/site-shell/app-icon";
import { m } from "@/paraglide/messages.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { desktopSections } from "./desktop-items";
import styles from "./home.module.css";

type DesktopItem = ReturnType<typeof desktopSections>[number]["apps"][number];

function AppAnchor({ item, className, ...props }: ComponentProps<"a"> & { item: DesktopItem }) {
  const external = "link" in item;
  return (
    <a
      {...props}
      className={cn(
        "group flex min-w-0 flex-col items-center gap-1 rounded-2xl text-center type-name text-balance wrap-anywhere hyphens-auto focus-visible:control-focus @max-[30rem]/apps:text-xs @min-[30rem]/apps:gap-1.5",
        external && "rounded-md @max-[20rem]/apps:-mx-1",
        className,
      )}
    >
      <span className="motion-safe:transition-transform motion-safe:group-hover:translate-y-[-3px] motion-safe:group-pressed:translate-y-px">
        {item.artwork ? (
          <AppIcon
            artwork={item.artwork}
            className="size-[clamp(3rem,16cqi,4.5rem)] border-2 shadow-paper group-pressed:shadow-none motion-safe:transition-shadow @min-[46rem]/home:size-[clamp(3.75rem,11.75cqi,4.5rem)]"
          />
        ) : (
          <item.icon aria-hidden="true" />
        )}
      </span>
      <span className="max-w-full link-label">
        {item.label}
        {external && (
          <ArrowUpRightIcon
            aria-hidden
            className="-me-1 inline size-4 align-middle link-label text-muted-foreground"
          />
        )}
      </span>
    </a>
  );
}

const AppLink = createLink(AppAnchor);

export function DesktopGrid({ server }: { server: GameServer }) {
  return (
    <nav aria-label={m.navigation()} className={`${styles.desktop} @container/apps`}>
      {desktopSections(server).map(({ id, title, apps }) => (
        <section key={id} aria-labelledby={`home-${id}`}>
          <div className="mb-2 flex items-center gap-2 px-0.5 @min-[30rem]/apps:mb-3 @min-[30rem]/apps:gap-3">
            <h2
              id={`home-${id}`}
              className="type-title wrap-anywhere hyphens-auto @max-[20rem]/apps:type-name"
            >
              <span className="journal-marker">{title}</span>
            </h2>
            <div className="flex-1 border-t border-dashed" />
          </div>
          <div className={styles.apps}>
            {apps.map((item) =>
              "link" in item ? (
                <Tooltip key={item.id}>
                  <TooltipTrigger
                    render={
                      <AppAnchor
                        item={item}
                        {...item.link}
                        aria-label={item.title}
                        aria-description={item.description}
                      />
                    }
                  />
                  <TooltipContent>
                    {item.title} · {item.description}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <AppLink key={item.id} item={item} to={item.to} search={{}} preload={false} />
              ),
            )}
          </div>
        </section>
      ))}
    </nav>
  );
}
