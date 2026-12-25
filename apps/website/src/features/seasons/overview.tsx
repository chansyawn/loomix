import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/ui/lib/utils";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { itemKindLabels } from "@/features/omnidex/browse/kinds";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { rewardsLocation } from "@/features/omnidex/rewards/labels";
import { ResourceImage, ResourcePhoto } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import type { Season, SeasonsData } from "./data";
import { seasonLocation } from "./search";

type Currencies = Pick<SeasonsData, "ordinaryCurrencies">;

export function OrdinaryKeepsakes({ ordinaryCurrencies }: Currencies) {
  return (
    <>
      {ordinaryCurrencies.map((currency) => (
        <EntryLink
          key={currency.id}
          {...omnidexEntryLocation(currency)}
          hash="keepsake-payments"
          className="inline-link type-body"
        >
          {m.ordinary_keepsakes()}
          {ordinaryCurrencies.length > 1 && ` · ${currency.name}`}
        </EntryLink>
      ))}
    </>
  );
}

function ClothingLinks({ season, count }: { season: Season; count: number }) {
  const themeSeasons = [String(season.id)];
  const items = count - season.toolSkinCount;
  return (
    <div className="my-2.5 grid min-w-0 content-center gap-2 border-s ps-3 pe-2.5 type-body text-balance hyphens-auto @md/page:my-3 @md/page:pe-3">
      {items > 0 && (
        <Link to="/clothing" search={{ themeSeasons }} className="inline-link">
          {m.clothing_items()} ({items})
        </Link>
      )}
      {season.toolSkinCount > 0 && (
        <Link to="/clothing" search={{ view: "toolSkins", themeSeasons }} className="inline-link">
          {m.tool_skins()} ({season.toolSkinCount})
        </Link>
      )}
    </div>
  );
}

function SeasonalItems({ season }: { season: Season }) {
  const themeSeasons = [String(season.id)];
  const destinations = {
    creature: { to: "/creatures", search: { themeSeasons } },
    furniture: { to: "/furniture", search: { themeSeasons } },
    clothing: { to: "/omnidex", search: { kinds: ["clothing"], themeSeasons } },
    lucaFruit: { to: "/construction", search: { view: "lucaFruits", themeSeasons } },
    utilityItem: { to: "/miscellaneous", search: { view: "utilities", themeSeasons } },
  } as const;
  return (
    <DetailChapter id="items" title={m.nav_omnidex()}>
      <div className="grid min-w-0 grid-cols-2 gap-2 @xl/page:grid-cols-3 @4xl/page:grid-cols-6">
        {season.groups.map(({ kind, count, preview }) => (
          <div
            key={kind}
            className={cn(
              "grid min-w-0 card-surface",
              kind === "clothing" && "col-span-2 grid-cols-2 gap-2",
            )}
          >
            <Link
              {...destinations[kind]}
              className="group flex min-w-0 flex-col justify-between gap-3 rounded-[inherit] p-2.5 hover:bg-muted @md/page:p-3"
            >
              <span className="flex items-start justify-between gap-1 type-name">
                <span className="min-w-0 text-balance hyphens-auto group-hover:text-link">
                  {itemKindLabels[kind]()}{" "}
                  <span className="type-body text-muted-foreground tabular-nums">{count}</span>
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="mt-0.5 hidden size-4 shrink-0 text-muted-foreground @sm/page:block"
                />
              </span>
              <span className="grid grid-cols-3 items-end gap-0.5">
                {preview.map((item) => (
                  <ResourceImage
                    key={item.id}
                    image={item.image}
                    variant="sticker"
                    alt=""
                    className="w-full max-w-14 artwork-lift"
                  />
                ))}
              </span>
            </Link>
            {kind === "clothing" && <ClothingLinks season={season} count={count} />}
          </div>
        ))}
      </div>
    </DetailChapter>
  );
}

function SeasonalRegion({ season }: { season: Season }) {
  const { region } = season;
  const search = { region: region.id, themeSeasons: [String(season.id)] };
  return (
    <DetailChapter id="starsea" title={m.season_starsea()}>
      <div className="grid min-w-0 items-center gap-4 card-panel @lg/page:grid-cols-[32%_1fr]">
        <Link
          to="/starsea"
          search={search}
          aria-label={region.name}
          className="aspect-video w-full max-w-xs justify-self-center"
        >
          <ResourcePhoto image={region.image} alt="" />
        </Link>
        <div className="grid min-w-0 justify-items-start gap-2">
          <Link to="/starsea" search={search} className="inline-link type-title">
            {region.name}
          </Link>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link
              to="/starsea"
              search={{ ...search, scope: "exploration" }}
              className="inline-link"
            >
              {m.islet_count({ count: region.explorationCount })}
            </Link>
            {region.encounterCount > 0 && (
              <Link
                to="/starsea"
                search={{ ...search, scope: "encounter", layout: "grid" }}
                className="inline-link"
              >
                {m.candidate_islets()} ({region.encounterCount})
              </Link>
            )}
          </div>
        </div>
      </div>
    </DetailChapter>
  );
}

export function Overview({ season, ordinaryCurrencies }: { season: Season } & Currencies) {
  const { neighbors } = season;
  return (
    <>
      {!!neighbors.length && (
        <DetailChapter
          id="neighbors"
          title={m.season_neighbors()}
          link={{
            label: m.entry_more({ label: m.nav_neighbors(), count: neighbors.length }),
            destination: { to: "/neighbors", search: { themeSeasons: [String(season.id)] } },
          }}
        >
          <div className="grid gap-2 @sm/page:grid-cols-3 @md/page:gap-4">
            {neighbors.map(({ id, name, avatar, keepsakes }) => (
              <div
                key={id}
                className="flex min-w-0 items-center gap-3 @sm/page:flex-col @sm/page:gap-1 @sm/page:text-center"
              >
                <EntryLink
                  to="/neighbors/$id"
                  params={{ id: String(id) }}
                  className="group flex min-w-0 items-center gap-2 type-name hover:text-link @sm/page:flex-col @sm/page:gap-1"
                >
                  <ResourceImage
                    image={avatar}
                    variant="card"
                    alt=""
                    className="size-14 shrink-0 artwork-lift @sm/page:size-24 @lg/page:size-28"
                  />
                  <span>{name}</span>
                </EntryLink>
                {!!keepsakes.length && (
                  <Link
                    to="/seasons"
                    search={{ season: season.id, view: "keepsakes", neighbor: id }}
                    hash="friend-switch"
                    className="ms-auto chapter-link max-w-[45%] text-end @sm/page:ms-0 @sm/page:max-w-full @sm/page:text-center"
                  >
                    <span className="min-w-0">{m.keepsakes()}</span>
                    <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </DetailChapter>
      )}
      {!!season.groups.length && <SeasonalItems season={season} />}
      <SeasonalRegion season={season} />
      <nav
        className="flex flex-wrap gap-x-6 gap-y-3 border-t pt-4"
        aria-label={m.collection_rewards()}
      >
        <OrdinaryKeepsakes ordinaryCurrencies={ordinaryCurrencies} />
        <Link {...rewardsLocation()} className="inline-link">
          {m.completion_rewards()}
        </Link>
        <Link {...rewardsLocation("categories")} className="inline-link">
          {m.category_rewards()}
        </Link>
        <Link {...seasonLocation(season.id, "story")} className="inline-link">
          {m.season_story()}
        </Link>
      </nav>
    </>
  );
}
