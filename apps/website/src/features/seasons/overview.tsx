import { Link } from "@tanstack/react-router";
import { GiftIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { EntryLink } from "@/features/entry-relations/links";
import { itemKindLabels } from "@/features/omnidex/browse/kinds";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ResourceImage } from "@/features/resources/resource-image";
import { DetailChapter } from "@/features/wiki-pages/detail-page/chapter";
import type { Season } from "./data";
import styles from "./season.module.css";

function SeasonNeighbors({ season }: { season: Season }) {
  return (
    <DetailChapter
      id="neighbors"
      title={m.season_neighbors()}
      link={{
        label: m.seo_catalog_title({ category: m.nav_neighbors() }),
        destination: { to: "/neighbors", search: { themeSeasons: [String(season.id)] } },
      }}
    >
      <div className="grid grid-cols-3 gap-x-2 gap-y-1">
        {season.neighbors.map(({ id, name, portrait, avatar, keepsakes }) => (
          <div key={id} className="row-span-3 grid min-w-0 grid-rows-subgrid justify-items-center">
            <EntryLink
              to="/neighbors/$id"
              params={{ id: String(id) }}
              className="group row-span-2 grid w-full min-w-0 grid-rows-subgrid justify-items-center rounded-xl text-center link-label focus-visible:control-focus"
            >
              <ResourceImage
                image={portrait ?? avatar}
                variant="card"
                alt=""
                className={cn(styles.portrait, "aspect-auto w-full artwork-lift")}
                fallback={
                  portrait &&
                  avatar && (
                    <ResourceImage
                      image={avatar}
                      alt=""
                      variant="card"
                      className="aspect-auto size-full"
                    />
                  )
                }
                eager
              />
              <span className="type-name text-balance @lg/page:type-title">{name}</span>
            </EntryLink>
            {!!keepsakes.length && (
              <Link
                to="/seasons"
                search={{ season: season.id, view: "keepsakes", neighbor: id }}
                hash="friend-switch"
                aria-label={`${name} · ${m.keepsakes()}`}
                className="inline-flex min-h-7 min-w-0 items-center justify-center gap-1 self-start rounded-xl px-0.5 text-center type-caption hyphens-auto link-label text-muted-foreground hover:bg-muted focus-visible:control-focus @xs/page:px-1.5 @lg/page:px-2 @lg/page:type-body"
              >
                <GiftIcon aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{m.keepsakes()}</span>
              </Link>
            )}
          </div>
        ))}
      </div>
    </DetailChapter>
  );
}

function SeasonalRegion({ season, ended }: { season: Season; ended: boolean }) {
  const { region } = season;
  const search = { region: region.id, themeSeasons: [String(season.id)] };
  const map = { to: "/starsea", search } as const;
  return (
    <DetailChapter
      id="starsea"
      title={m.season_starsea()}
      link={{ label: m.season_map(), destination: map }}
    >
      <div className={styles.starsea}>
        <Link {...map} tabIndex={-1} className={styles.station}>
          <ResourceImage
            image={region.image}
            alt=""
            variant="cover"
            className="absolute inset-0 aspect-auto size-full [&>img]:object-bottom"
            eager
          />
          <span className={styles.regionName}>{region.name}</span>
        </Link>
        <div className={styles.islets}>
          <Link
            to="/starsea"
            search={{ ...search, scope: "exploration", layout: "grid" }}
            className={styles.islet}
          >
            <strong>{region.explorationCount}</strong>
            <span>{m.islet_exploration()}</span>
          </Link>
          {region.encounterCount > 0 && (
            <Link
              to="/starsea"
              search={{ ...search, scope: "encounter", layout: "grid" }}
              className={styles.islet}
            >
              <strong>{region.encounterCount}</strong>
              <span>
                {m.candidate_islets()}
                {ended && <span className="block type-caption">{m.season_ended()}</span>}
              </span>
            </Link>
          )}
        </div>
      </div>
    </DetailChapter>
  );
}

function SeasonalItems({ season }: { season: Season }) {
  const themeSeasons = [String(season.id)];
  const destinations = {
    creature: { to: "/creatures", search: { themeSeasons } },
    furniture: { to: "/furniture", search: { themeSeasons } },
    clothing: { to: "/clothing", search: { themeSeasons } },
    lucaFruit: { to: "/construction", search: { view: "lucaFruits", themeSeasons } },
    utilityItem: { to: "/miscellaneous", search: { view: "utilities", themeSeasons } },
    toolSkin: { to: "/clothing", search: { view: "toolSkins", themeSeasons } },
  } as const;
  const labels = { ...itemKindLabels, clothing: m.clothing_items, toolSkin: m.tool_skins };
  const count = season.groups.reduce((sum, group) => sum + group.count, 0);
  return (
    <DetailChapter
      id="items"
      title={m.season_items()}
      link={{
        label: `${m.nav_all_items()} · ${count}`,
        destination: { to: "/omnidex", search: { themeSeasons } },
      }}
    >
      <div className={styles.groups}>
        {season.groups.map(({ kind, count, preview }) => (
          <Link
            key={kind}
            {...destinations[kind]}
            className="group grid min-w-0 content-between gap-1.5 card-surface p-2.5 link-label hover:bg-muted focus-visible:control-focus @lg/page:p-3"
          >
            <span className="flex items-baseline justify-between gap-1.5">
              <span className="min-w-0 type-name text-balance hyphens-auto">{labels[kind]()}</span>
              <span className="shrink-0 type-title whitespace-nowrap text-muted-foreground tabular-nums">
                {count}
              </span>
            </span>
            {!!preview.length && (
              <span className={styles.shelf}>
                {preview.map(({ id, image }) => (
                  <ItemSticker
                    key={id}
                    item={{ id, image }}
                    interactive
                    className={styles.preview}
                  />
                ))}
              </span>
            )}
          </Link>
        ))}
      </div>
    </DetailChapter>
  );
}

export function Overview({ season, ended }: { season: Season; ended: boolean }) {
  return (
    <>
      <div className={styles.featured}>
        {!!season.neighbors.length && <SeasonNeighbors season={season} />}
        <SeasonalRegion season={season} ended={ended} />
      </div>
      {!!season.groups.length && <SeasonalItems season={season} />}
    </>
  );
}
