import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { Rewards } from "@/features/entry-relations/reward-item";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { rewardsLocation } from "@/features/omnidex/rewards/labels";
import { Milestones } from "@/features/omnidex/rewards/milestones";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import type { Season } from "./data";

export function SeasonRewards({ season }: { season: Season }) {
  const themeSeasons = [String(season.id)];
  return (
    <>
      {!!season.collections.length && (
        <DetailChapter
          id="series"
          title={m.creature_series()}
          count={season.collections.length}
          link={{ label: m.completion_rewards(), destination: rewardsLocation() }}
        >
          <div className="grid min-w-0 gap-3 @xl/page:grid-cols-2">
            {season.collections.map((collection) => (
              <div className="grid min-w-0 gap-3 card-panel" key={collection.id}>
                <EntryLink
                  {...omnidexEntryLocation(collection)}
                  className="group grid min-w-0 items-center gap-2 hover:text-link @sm:grid-cols-[minmax(0,1fr)_7.5rem]"
                >
                  <span className="min-w-0 type-name">
                    {collection.name}
                    <span className="mt-1 block type-caption text-muted-foreground">
                      {m.variety_count({ count: collection.memberCount })}
                    </span>
                  </span>
                  <span className="flex items-center">
                    {collection.members.map((item) => (
                      <ResourceImage
                        key={item.id}
                        image={item.image}
                        alt=""
                        variant="sticker"
                        className="size-10 artwork-lift"
                      />
                    ))}
                  </span>
                </EntryLink>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2">
                  <span className="type-caption text-muted-foreground">
                    {m.completion_rewards()}
                  </span>
                  <Rewards entries={collection.rewards} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/creatures" search={{ themeSeasons }} className="inline-link">
              {season.name} · {m.nav_creatures()}
            </Link>
            <Link to="/creatures" search={{ themeSeasons, view: "series" }} className="inline-link">
              {season.name} · {m.creature_series()}
            </Link>
          </div>
        </DetailChapter>
      )}
      {!!season.milestones.length && (
        <DetailChapter
          id="milestones"
          title={m.omnidex_reward()}
          link={{ label: m.category_rewards(), destination: rewardsLocation("categories") }}
        >
          <p className="type-body text-muted-foreground">
            {m.season_threshold({ season: season.name })}
          </p>
          <Milestones tiers={season.milestones} seasonName={season.name} />
        </DetailChapter>
      )}
    </>
  );
}
