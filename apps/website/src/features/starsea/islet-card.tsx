import { SeasonMarked } from "@/features/seasons/marks";
import { RelationIconLinks } from "@/features/entry-relations/relation-icon-group";
import { m } from "@/paraglide/messages.js";
import { CardPhoto, WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { IsletTime } from "./islet-time";
import { IsletIcon } from "./islet-icon";
import { isletSummary } from "./islet-summary";
import styles from "./map.module.css";
import type { IsletResult } from "./query";

export function IsletCard({ islet, showRegion }: { islet: IsletResult; showRegion: boolean }) {
  return (
    <SeasonMarked
      layout="photo16x9"
      themeSeasons={islet.themeSeasons}
      endMark={
        !islet.exploration &&
        islet.neighbors.length > 0 && (
          <RelationIconLinks
            layout="corner"
            label={m.encounter_neighbors()}
            items={islet.neighbors}
            destination={({ id }) => ({ to: "/neighbors/$id", params: { id: String(id) } })}
          />
        )
      }
    >
      <WideCard
        destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
        subtitle={isletSummary(islet, showRegion)}
        name={
          <>
            {islet.icon && (
              <span className="relative me-1 ps-4.5">
                <IsletIcon image={islet.icon} className="absolute inset-0 m-auto size-4.5" />
              </span>
            )}
            {islet.name} <IsletTime hour={islet.lockedHour} compact />
          </>
        }
      >
        <span className="mx-auto block aspect-video h-full max-w-full">
          <CardPhoto
            image={islet.image}
            className={islet.illustrated ? undefined : `p-2 ${styles.sky} [&_img]:object-contain`}
          />
        </span>
      </WideCard>
    </SeasonMarked>
  );
}
