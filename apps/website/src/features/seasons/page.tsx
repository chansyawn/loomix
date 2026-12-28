import { BookOpenIcon, GiftIcon, LayoutGridIcon, TrophyIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { TabsContent } from "@/ui/components/tabs";
import { AnchorContent } from "@/features/wiki-pages/anchor-content";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs, type PageTab } from "@/features/wiki-pages/page-tabs";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import type { SeasonsData } from "./data";
import { useGameServer } from "@/features/game-server/use-game-server";
import { seasonOnServer, seasonStatus, selectSeason, useSeasonTime } from "./calendar";
import { SeasonHeader } from "./header";
import { SeasonKeepsakes } from "./keepsakes";
import { Overview } from "./overview";
import { SeasonRewards } from "./rewards";
import { seasonViewSearch, type SeasonsSearch } from "./search";
import { Story } from "./story";

function seasonTabs(): PageTab<SeasonsSearch["view"]>[] {
  return [
    { value: "overview", label: m.overview(), icon: <LayoutGridIcon /> },
    { value: "keepsakes", label: m.keepsakes(), icon: <GiftIcon /> },
    { value: "rewards", label: m.collection_rewards(), icon: <TrophyIcon /> },
    { value: "story", label: m.season_story(), icon: <BookOpenIcon /> },
  ];
}

export function SeasonsPage({
  data,
  initialTime,
  search,
  onChange,
}: {
  data: SeasonsData;
  initialTime: number;
  search: SeasonsSearch;
  onChange: (next: SeasonsSearch) => void;
}) {
  const server = useGameServer();
  const seasons = data.seasons.map((season) => seasonOnServer(season, server));
  const now = useSeasonTime(seasons, initialTime);
  const season = selectSeason(seasons, search.season, now);
  const title = m.nav_seasons();
  if (!season)
    return (
      <PageFrame title={title}>
        <PageEmpty title={m.list_empty({ title })} />
      </PageFrame>
    );
  const { view } = search;
  const ended = !!season.period && seasonStatus(season.period, now) === "ended";
  return (
    <PageFrame
      title={title}
      heading={
        <SeasonHeader
          season={season}
          seasons={seasons}
          now={now}
          onSelect={(id) => onChange(seasonViewSearch(id, view))}
        />
      }
    >
      <PageTabs
        tabs={seasonTabs()}
        view={view}
        label={m.list_views_aria({ title })}
        onViewChange={(next) => onChange(seasonViewSearch(season.id, next))}
      >
        <TabsContent key={`${season.id}-${view}`} value={view} className="min-w-0">
          <AnchorContent
            contentKey={search.compare ? "compare" : (search.chapter ?? search.neighbor)}
            fallbackHash={search.chapter ? "chapter" : undefined}
            className="grid min-w-0 gap-4 border-t pt-3 wrap-anywhere @lg/page:gap-6 @lg/page:pt-4"
          >
            {view === "overview" && <Overview season={season} ended={ended} />}
            {view === "keepsakes" && (
              <SeasonKeepsakes
                season={season}
                ended={ended}
                neighbor={search.neighbor}
                compare={search.compare}
                onCompare={() => onChange({ ...search, compare: !search.compare })}
              />
            )}
            {view === "rewards" && <SeasonRewards season={season} />}
            {view === "story" && <Story season={season} chapter={search.chapter} />}
          </AnchorContent>
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}

export function SeasonsLoading() {
  return (
    <PageFrame title={m.nav_seasons()} heading={<Skeleton className="mb-3 h-16 w-full" />} loading>
      <Skeleton className="mb-5 h-10 w-full max-w-md" />
      <div className="grid gap-4 @3xl/page:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-52" />
        <Skeleton className="h-28 @3xl/page:h-52" />
      </div>
    </PageFrame>
  );
}
