import { SeasonIcons } from "@/features/seasons/marks";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, MapIcon } from "lucide-react";
import { activityLocation } from "@/features/handbook/location";
import { EntryLink } from "@/features/entry-relations/links";
import { RelationIconGroup } from "@/features/entry-relations/relation-icon-group";
import { NeighborAvatars } from "@/features/neighbors/avatar-link";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/utils";
import type { IsletResult } from "./query";
import { isletMapLocation } from "./search";
import { IsletTime } from "./islet-time";
import { mineralTagId } from "./spawns";
import styles from "./workspace.module.css";

export function IsletPreview({ islet, single }: { islet: IsletResult; single: boolean }) {
  const resources = islet.regions[0]?.resources;
  return (
    <section aria-label={islet.name} className={cn("min-w-0 space-y-2", !single && styles.preview)}>
      <div className={cn("flex items-center gap-3", styles.previewHeader)}>
        {single && islet.illustrated && (
          <div className={cn("aspect-video w-1/3 shrink-0 drop-shadow-photo", styles.previewPhoto)}>
            <ResourcePhoto image={islet.image} alt="" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex min-w-0 items-center gap-1">
            <SeasonIcons themeSeasons={islet.themeSeasons} />
            <h2 aria-live="polite" className="min-w-0 type-title wrap-anywhere">
              {islet.name}
            </h2>
          </div>
          <EntryLink
            to="/islets/$id"
            params={{ id: String(islet.id) }}
            className="control-row -me-1 flex min-h-7 items-center gap-1 rounded-lg px-1 type-name link-label"
          >
            {m.detail()} <ArrowRightIcon aria-hidden className="size-4" />
          </EntryLink>
        </div>
      </div>
      {(single || islet.encounterEnded) && (
        <p className="type-caption wrap-anywhere text-muted-foreground">
          {islet.exploration ? m.islet_exploration() : m.islet_encounter()}
          {islet.encounterEnded && ` · ${m.season_ended()}`}
        </p>
      )}
      {islet.requiredDistinctVisits && (
        <p className="type-caption text-muted-foreground">
          {m.islet_visits({ count: islet.requiredDistinctVisits })}
        </p>
      )}
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption wrap-anywhere">
        <IsletTime hour={islet.lockedHour} />
        {resources && (
          <span>
            {resources.categories
              .map(({ id, name }) => (id === mineralTagId ? m.starsea_deposits() : name))
              .join(m.list_separator())}
          </span>
        )}
      </p>
      {[
        { id: "specialties", label: m.islet_specialty_heading(), items: islet.specialties },
        { id: "creatures", label: m.nav_creatures(), items: islet.creatures },
      ].map(
        ({ id, label, items }) =>
          items.length > 0 && (
            <div key={id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="type-caption wrap-anywhere text-muted-foreground">
                {label}
                {islet.matched?.kind === id && (
                  <span className="ms-2 journal-marker text-foreground">{islet.matched.name}</span>
                )}
              </span>
              <RelationIconGroup items={items} label={label} destination={relatedItemLocation} />
            </div>
          ),
      )}
      {islet.neighbors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 type-caption">
            <span className="text-muted-foreground">{m.encounter_neighbors()}</span>
            <EntryLink {...activityLocation("hangouts")} className="inline-link">
              {m.hangout_view_rewards()}
            </EntryLink>
          </div>
          <NeighborAvatars
            neighbors={islet.neighbors.map(({ id, name, image }) => ({ id, name, avatar: image }))}
          />
        </div>
      )}
      {single && (
        <Button
          nativeButton={false}
          render={<Link {...isletMapLocation(islet.regions[0]!.id, islet.id)} />}
          className="w-full"
        >
          <MapIcon />
          <span className="truncate">{m.map_browse_region()}</span>
        </Button>
      )}
    </section>
  );
}
