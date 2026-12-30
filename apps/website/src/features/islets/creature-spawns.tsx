import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { filterRelations } from "@/features/entry-relations/model";
import { formatProbability } from "@/features/localization/probability";
import { SearchInput } from "@/features/name-search/search-input";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { landingLevelName } from "@/features/starsea/landing-level";
import { isletSpawnTiers } from "@loomix/game/starsea";
import type { IsletDetail } from "@/features/starsea/view";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { referenceNotes } from "@/features/wiki-pages/reference-notes";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { cn } from "@/ui/lib/utils";
import styles from "./creature-spawns.module.css";

type Creature = IsletDetail["creatures"][number];
type Tier = ReturnType<typeof isletSpawnTiers>[number];

export function IsletCreatures({ heading, islet }: { heading: DetailHeading; islet: IsletDetail }) {
  const [keyword, setKeyword] = useReadingState("keyword", "", heading.id);
  const [category, setCategory] = useReadingState("creatureGroup", "", heading.id);
  const { creatures } = islet;
  const categories = new Map(creatures.map(({ group }) => [String(group.id), group.label]));
  const options = Array.from(categories, ([value, label]) => ({ value, label }));
  const matches = filterRelations(creatures, keyword);
  const counts = new Map([["", matches.length]]);
  for (const { group } of matches) {
    const key = String(group.id);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const visible = category ? matches.filter((item) => String(item.group.id) === category) : matches;
  const filtered = visible.length !== creatures.length;
  const tiers = creatures.some((item) => item.sources.length)
    ? isletSpawnTiers(islet.levelWeights)
    : [];
  return (
    <DetailChapter
      {...heading}
      count={filtered ? `${visible.length} / ${creatures.length}` : creatures.length}
      actions={(scrollToHeading) => (
        <>
          <SearchInput
            size="sm"
            className="w-1/2 max-w-52"
            ariaLabel={m.creature_search_name()}
            placeholder={m.search()}
            value={keyword}
            onValueChange={(next) => {
              scrollToHeading();
              setKeyword(next);
            }}
          />
          {(tiers.length > 0 || options.length > 1) && (
            <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
              {tiers.length > 0 && (
                <div className="flex min-w-0 items-center gap-2">
                  <h3 className="type-name wrap-anywhere">{m.starsea_spawn_probability()}</h3>
                  <ReferenceBadge
                    subject={m.starsea_spawn_probability()}
                    note={referenceNotes.creatureSpawns()}
                  />
                </div>
              )}
              {options.length > 1 && (
                <div className={styles.choices}>
                  <ListChoiceToggle
                    label={m.creature_type()}
                    options={options}
                    counts={counts}
                    value={category}
                    onChange={(next) => {
                      scrollToHeading();
                      setCategory(next);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
    >
      {visible.length ? (
        <Table
          className={cn(styles.spawns, "table-fixed")}
          containerProps={{ className: cn("overflow-visible", filtered && styles.filtered) }}
          aria-label={
            tiers.length ? `${heading.title} · ${m.starsea_spawn_probability()}` : heading.title
          }
        >
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{m.name()}</TableHead>
              <TableHead scope="col" className={styles.category}>
                {m.category()}
              </TableHead>
              <TableHead scope="col" className={styles.location}>
                {m.starsea_spawn_location()}
              </TableHead>
              {tiers.map(({ tier, levels }) => (
                <TableHead key={tier} scope="col" className={styles.chance}>
                  {levels.map(landingLevelName).join(" / ")}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((item) => (
              <CreatureRows key={item.id} item={item} islet={islet} tiers={tiers} />
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className={cn(styles.filtered, "type-body text-muted-foreground")}>
          {m.list_no_matches({ title: categories.get(category) ?? heading.title })}
        </p>
      )}
    </DetailChapter>
  );
}

function CreatureRows({
  item,
  islet,
  tiers,
}: {
  item: Creature;
  islet: IsletDetail;
  tiers: Tier[];
}) {
  // 单岛名单可以没有刷新配置。跨区探索时按区域逐行对照。
  const sources = item.sources.length ? item.sources : [null];
  return sources.map((source) => {
    const region = islet.regions.find(({ id }) => id === source?.regionId);
    const location = item.listed
      ? [islet.name, item.sources.length > 1 && region?.name].filter(Boolean).join(" · ")
      : region?.name;
    const best = Math.max(...tiers.map(({ tier }) => source?.shares[tier] ?? 0));
    return (
      <TableRow key={source?.regionId ?? "listed"} data-anchor-context="">
        <TableHead scope="row">
          <GameplayRelationItem
            layout="primary"
            lines="all"
            itemId={item.id}
            name={item.name}
            media={item.image}
            rarity={item.rarity}
            note={[item.group.label, location].join(" · ")}
            destination={relatedItemLocation(item)}
          />
        </TableHead>
        <TableCell className={styles.category}>{item.group.label}</TableCell>
        <TableCell className={styles.location}>
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0",
                item.listed ? "rounded-full bg-link" : "rotate-45 border-[1.5px] border-ring",
              )}
            />
            {location}
          </span>
        </TableCell>
        {tiers.map(({ tier }) => {
          const value = source?.shares[tier];
          return (
            <TableCell key={tier} className={styles.chance}>
              <span className={value === best ? "font-semibold" : "text-muted-foreground"}>
                {value !== undefined ? formatProbability(value) : "—"}
              </span>
            </TableCell>
          );
        })}
      </TableRow>
    );
  });
}
