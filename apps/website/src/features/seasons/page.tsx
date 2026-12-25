import { Link } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { TabsContent } from "@/ui/components/tabs";
import { AnchorContent } from "@/features/wiki-pages/anchor-content";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs, type PageTab } from "@/features/wiki-pages/page-tabs";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import type { SeasonsData } from "./data";
import { SeasonHeader } from "./header";
import { SeasonKeepsakes } from "./keepsakes";
import { Overview } from "./overview";
import { SeasonRewards } from "./rewards";
import { seasonLocation, selectSeason, type SeasonsSearch } from "./search";
import { Story } from "./story";

function seasonTabs(): PageTab<SeasonsSearch["view"]>[] {
  return [
    { value: "overview", label: m.overview() },
    { value: "keepsakes", label: m.keepsakes() },
    { value: "rewards", label: m.omnidex_reward() },
    { value: "story", label: m.season_story() },
  ];
}

export function SeasonsPage({
  data,
  search,
  onChange,
}: {
  data: SeasonsData;
  search: SeasonsSearch;
  onChange: (next: SeasonsSearch) => void;
}) {
  const { seasons, ordinaryCurrencies } = data;
  const season = selectSeason(seasons, search.season);
  const title = m.nav_seasons();
  if (!season)
    return (
      <PageFrame title={title}>
        <PageEmpty title={m.list_empty({ title })} />
      </PageFrame>
    );
  const { view } = search;
  return (
    <PageFrame
      title={title}
      action={
        seasons.length > 1 && (
          <nav className="flex flex-wrap gap-x-4 gap-y-2" aria-label={title}>
            {seasons.map((item) => (
              <Link
                key={item.id}
                {...seasonLocation(item.id)}
                aria-current={item.id === season.id ? "page" : undefined}
                className={item.id === season.id ? "type-name" : "inline-link type-body"}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        )
      }
    >
      <SeasonHeader key={season.id} season={season} />
      <PageTabs
        tabs={seasonTabs()}
        view={view}
        label={m.list_views_aria({ title })}
        onViewChange={(next) =>
          onChange({ season: season.id, view: next, neighbor: null, chapter: null })
        }
      >
        <TabsContent key={view} value={view} className="min-w-0">
          <AnchorContent
            key={search.chapter ?? search.neighbor}
            className="grid min-w-0 gap-6 pt-2 wrap-anywhere"
          >
            {view === "overview" && (
              <Overview season={season} ordinaryCurrencies={ordinaryCurrencies} />
            )}
            {view === "keepsakes" && (
              <SeasonKeepsakes
                season={season}
                neighbor={search.neighbor}
                ordinaryCurrencies={ordinaryCurrencies}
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
    <PageFrame title={m.nav_seasons()} loading>
      <Skeleton className="mb-4 h-56 w-full" />
      <Skeleton className="mb-5 h-10 w-full max-w-md" />
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((id) => (
          <Skeleton key={id} className="h-28" />
        ))}
      </div>
    </PageFrame>
  );
}
