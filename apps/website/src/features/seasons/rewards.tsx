import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { Rewards } from "@/features/entry-relations/reward-item";
import { SeriesImage } from "@/features/omnidex/display/series-image";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { collectionAnchor } from "@/features/omnidex/rewards/labels";
import { Milestones } from "@/features/omnidex/rewards/milestones";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import { cn } from "@/ui/lib/utils";
import type { Season } from "./data";
import { sharedCompletion } from "./reward-comparison";

function Completions({ collections }: Pick<Season, "collections">) {
  const common = sharedCompletion(collections);
  return (
    <>
      {common && (
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 type-body">
          <span className="text-muted-foreground">
            {m.season_series_reward({ count: common.memberCount })}
          </span>
          <Rewards entries={common.rewards} hideSingleQuantity />
        </div>
      )}
      <ul className="grid grid-cols-2 gap-x-2.5 gap-y-3">
        {collections.map((collection) => (
          <li
            key={collection.id}
            id={collectionAnchor(collection.id)}
            data-anchor-highlight=""
            tabIndex={-1}
            className="min-w-0 scroll-mt-4"
          >
            <EntryLink
              {...omnidexEntryLocation(collection)}
              className="group flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2 text-center type-name text-balance hyphens-auto link-label hover:bg-muted focus-visible:control-focus @lg:py-3"
            >
              <span className="relative isolate aspect-[1.75] w-full max-w-36 @lg:max-w-42">
                <SeriesImage
                  cover={collection.image}
                  images={collection.members.map((member) => member.image)}
                  tone="aqua"
                />
              </span>
              <span>{collection.name}</span>
              {!common && (
                <span className="type-caption text-muted-foreground">
                  {collection.memberCount
                    ? m.variety_count({ count: collection.memberCount })
                    : m.members_unknown()}
                </span>
              )}
            </EntryLink>
            {!common && <Rewards entries={collection.rewards} hideSingleQuantity />}
          </li>
        ))}
      </ul>
    </>
  );
}

export function SeasonRewards({ season }: { season: Season }) {
  const themeSeasons = [String(season.id)];
  const { milestones, collections } = season;
  return (
    <div
      className={cn(
        "grid min-w-0 items-start gap-6 @2xl/page:gap-[clamp(1.5rem,4cqi,3rem)]",
        milestones.length > 0 && collections.length > 0 && "@2xl/page:grid-cols-2",
      )}
    >
      {!!milestones.length && (
        <DetailChapter
          id="milestones"
          title={m.quantity_rewards()}
          link={{
            label: m.seo_catalog_title({ category: m.nav_creatures() }),
            destination: { to: "/creatures", search: { themeSeasons } },
          }}
        >
          <p className="mb-2 type-body text-pretty text-muted-foreground">
            {m.season_threshold({ season: season.name })}
          </p>
          <Milestones tiers={milestones} seasonName={season.name} detailed />
        </DetailChapter>
      )}
      {!!collections.length && (
        <DetailChapter
          id="series"
          title={m.completion_rewards()}
          link={{
            label: m.creature_series(),
            destination: { to: "/creatures", search: { themeSeasons, view: "series" } },
          }}
        >
          <Completions collections={collections} />
        </DetailChapter>
      )}
    </div>
  );
}
