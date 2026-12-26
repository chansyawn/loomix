import { Fragment } from "react";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { filterRelations, relationSearchThreshold } from "@/features/entry-relations/model";
import { SearchInput } from "@/features/name-search/search-input";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { SpawnComparison, SpawnWeightHint, variantName } from "@/features/starsea/spawn-comparison";
import type { IsletDetail } from "@/features/starsea/view";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";

type Region = IsletDetail["resources"][number];

const choiceClass = "h-auto min-h-(--control-size) shrink whitespace-normal";

function CreatureTables({
  islet,
  region,
  keyword,
}: {
  islet: IsletDetail;
  region: Region;
  keyword: string;
}) {
  const section = `creatures-${region.id}`;
  const [regional, setRegional] = useReadingState("allCandidates", false, section);
  const [variant, setVariant] = useReadingState(
    "spawnVariant",
    region.variant ?? "regular",
    section,
  );
  const displayed = islet.creatures ?? [];
  const listed = new Set(displayed.map(({ id }) => id));
  const items = regional ? [...displayed, ...islet.regionalCreatures] : displayed;
  const selected = region.groups.filter((group) => group.variant === variant);
  const total = selected.reduce((sum, group) => sum + group.candidates.length, 0);
  const filtered = filterRelations(items, keyword);
  const groups = selected.flatMap(({ tagId, candidates }) => {
    const byItem = new Map(candidates.map((candidate) => [candidate.itemId, candidate]));
    const rows = filtered.flatMap((item) => {
      const candidate = byItem.get(item.id);
      return candidate ? [{ ...candidate, item }] : [];
    });
    return rows.length ? [{ tagId, rows }] : [];
  });
  const scopeLabel = m.nav_creatures();
  const chooseVariant = regional || !region.variant;
  return (
    <div className="grid min-w-0 gap-3">
      {islet.resources.length > 1 && <h3 className="type-title">{region.name}</h3>}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <ToggleGroup
          aria-label={scopeLabel}
          className="max-w-full items-stretch"
          value={[regional ? "regional" : "displayed"]}
          onValueChange={([next]) => {
            if (!next) return;
            setRegional(next === "regional");
            if (next === "displayed" && region.variant) setVariant(region.variant);
          }}
        >
          <ToggleGroupItem value="displayed" className={choiceClass}>
            {m.starsea_displayed()} <FilterCount count={displayed.length} />
          </ToggleGroupItem>
          <ToggleGroupItem value="regional" className={choiceClass}>
            {m.starsea_candidates()} <FilterCount count={total} />
          </ToggleGroupItem>
        </ToggleGroup>
        {chooseVariant ? (
          <ToggleGroup
            size="sm"
            aria-label={m.starsea_creature_spawns()}
            className="max-w-full items-stretch"
            value={[variant]}
            onValueChange={([next]) => {
              if (next === "night" || next === "regular") setVariant(next);
            }}
          >
            {(["regular", "night"] as const).map((value) => (
              <ToggleGroupItem key={value} value={value} className={choiceClass}>
                {variantName(value)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : (
          <span className="type-caption text-muted-foreground">{variantName(variant)}</span>
        )}
      </div>
      <SpawnWeightHint />
      {groups.map(({ tagId, rows }) => (
        <Fragment key={tagId}>
          {selected.length > 1 && (
            <h3 className="type-name @xl:hidden">{rows[0]!.item.group.label}</h3>
          )}
          <SpawnComparison
            label={rows[0]!.item.group.label}
            rows={rows}
            getKey={({ item }) => item.id}
            renderName={({ item }) => (
              <GameplayRelationItem
                layout="primary"
                lines="all"
                name={item.name}
                note={
                  [
                    regional && listed.has(item.id) && m.starsea_displayed(),
                    item.explorationCount > 0 && m.islet_count({ count: item.explorationCount }),
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
                rarity={item.rarity}
                media={item.image}
                destination={relatedItemLocation(item)}
              />
            )}
          />
        </Fragment>
      ))}
      {!groups.length && (
        <p className="type-body text-muted-foreground">
          {m.list_no_matches({ title: scopeLabel })}
        </p>
      )}
    </div>
  );
}

export function IsletCreatureChapter({ id, title, islet }: DetailHeading & { islet: IsletDetail }) {
  const [keyword, setKeyword] = useReadingState("keyword", "", id);
  const searchable =
    (islet.creatures?.length ?? 0) + islet.regionalCreatures.length >= relationSearchThreshold;
  return (
    <DetailChapter
      id={id}
      title={title}
      actions={
        searchable
          ? (scrollToHeading) => (
              <SearchInput
                size="sm"
                className="w-full @xl:w-52"
                ariaLabel={m.creature_search_name()}
                placeholder={m.creature_search_name()}
                value={keyword}
                onValueChange={(value) => {
                  scrollToHeading();
                  setKeyword(value);
                }}
              />
            )
          : undefined
      }
    >
      <div className="grid min-w-0 gap-4">
        {islet.resources.map((region) => (
          <CreatureTables key={region.id} region={region} islet={islet} keyword={keyword} />
        ))}
      </div>
    </DetailChapter>
  );
}
