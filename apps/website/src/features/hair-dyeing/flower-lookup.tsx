import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { createNameMatcher } from "@/features/name-search/matcher";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ResourceImage } from "@/features/resources/resource-image";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { SearchInput } from "@/ui/components/search-input";
import { ColorSpot } from "./color-spot";
import { RarityFilter } from "./filters";
import { FlowerRelation } from "./flower-relation";
import type { HairDyeingData, MatchedFlower } from "./model";
import { flowerDyeingResults, type FlowerDyeingResult } from "./query";
import { FlowerList, ResultCount, ShadeDots } from "./recipe-materials";

function FlowerMatch({ data, flower }: { data: HairDyeingData; flower: MatchedFlower }) {
  const color = data.singleByColor.get(flower.tag)?.group?.color;
  return (
    <span className="inline-flex min-w-0 items-center gap-1 type-caption wrap-anywhere text-muted-foreground">
      {color && <ColorSpot color={color} className="size-3.5" />}
      {data.colorLabels.get(flower.tag)}
    </span>
  );
}

type Pairing = {
  id: string;
  group: FlowerDyeingResult["group"];
  partner?: FlowerDyeingResult["partners"][number];
};

function FlowerPairings({
  data,
  flower,
  pairings,
  choice,
  onChange,
}: {
  data: HairDyeingData;
  flower: MatchedFlower;
  pairings: Pairing[];
  choice?: string;
  onChange: (choice: string) => void;
}) {
  const picked = pairings.find(({ id }) => id === choice) ?? pairings[0];
  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1">
        <FlowerRelation flower={flower} detailed />
        <span className="inline-flex flex-wrap items-center gap-1.5 type-caption text-muted-foreground">
          {m.dye_matching_color()} <FlowerMatch data={data} flower={flower} />
        </span>
      </div>
      {picked ? (
        <>
          <div className="grid min-h-36 flex-1 auto-rows-max content-start gap-1 overflow-y-auto">
            {pairings.map(({ id, group, partner }) => (
              <button
                type="button"
                key={id}
                aria-pressed={id === picked.id}
                onClick={() => onChange(id)}
                className="control-row grid min-h-13 grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-2xl px-2 py-1 text-start wrap-anywhere focus-visible:control-focus-inset"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {partner ? (
                    <>
                      <ResourceImage
                        image={partner.flowers[0].image}
                        variant="sticker"
                        alt=""
                        className="size-9 shrink-0"
                      />
                      <span className="grid min-w-0">
                        <span className="sr-only">{m.dye_pair({ color: partner.tag })}</span>
                        <span className="type-name" aria-hidden="true">
                          {partner.tag}
                        </span>
                        <ResultCount count={partner.flowers.length} />
                      </span>
                    </>
                  ) : (
                    <span className="type-name">{m.single_dye()}</span>
                  )}
                </span>
                <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="flex min-w-0 items-center justify-end gap-1.5 text-end text-balance hyphens-auto">
                  <ColorSpot color={group.color} className="size-5" />
                  {group.name}
                </span>
              </button>
            ))}
          </div>
          <section className="flex max-h-[42%] min-h-24 flex-col gap-3 border-t border-dashed pt-3">
            <h3 className="flex shrink-0 flex-wrap items-center justify-between gap-2 type-title wrap-anywhere">
              {picked.group.name} <ShadeDots group={picked.group} variant="summary" />
            </h3>
            <div key={picked.id} className="-m-1 min-h-0 overflow-y-auto p-1">
              {picked.partner ? (
                <FlowerList flowers={picked.partner.flowers} />
              ) : (
                <p className="type-body text-muted-foreground">
                  {m.hair_color_use_flower({ name: flower.name })}
                </p>
              )}
            </div>
          </section>
        </>
      ) : (
        <p className="text-muted-foreground">{m.no_matching_dye()}</p>
      )}
    </>
  );
}

export function FlowerLookup({ data }: { data: HairDyeingData }) {
  const [keyword, setKeyword] = useState("");
  const [match, setMatch] = useState("");
  const [rarity, setRarity] = useState<number | null>(null);
  const [selectedId, setSelected] = useState<number | null>(null);
  const [choice, setChoice] = useState<string>();
  const matches = createNameMatcher(keyword);
  const candidates = (match ? [match] : data.colors).flatMap((tag) =>
    data.flowersByColor
      .get(tag)!
      .filter((flower) => (rarity === null || flower.rarity === rarity) && matches(flower.name)),
  );
  const selected = candidates.find((flower) => flower.id === selectedId) ?? candidates[0];
  const results = selected ? flowerDyeingResults(data, selected, rarity) : [];
  const pairings: Pairing[] = results.flatMap(({ group, single, partners }) => [
    ...(single ? [{ id: `${selected.id}:single`, group }] : []),
    ...partners.map((partner) => ({
      id: `${selected.id}:${partner.flowers[0].id}`,
      group,
      partner,
    })),
  ]);
  return (
    <ToolWorkspace
      title={m.available_hair_color()}
      summary={
        selected && (
          <>
            <ItemSticker item={selected} className="size-10" />
            <span className="min-w-0 flex-1 truncate type-name">{selected.name}</span>
            <span className="type-caption text-muted-foreground">
              {m.dye_recipe_count({ count: pairings.length })}
            </span>
          </>
        )
      }
      result={
        selected ? (
          <FlowerPairings
            key={`${selected.id}:${rarity}`}
            data={data}
            flower={selected}
            pairings={pairings}
            choice={choice}
            onChange={setChoice}
          />
        ) : (
          <p className="type-body text-muted-foreground">{m.no_matching_flowers()}</p>
        )
      }
    >
      {(showResult) => (
        <>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <SearchInput
              ariaLabel={m.flower_search()}
              placeholder={m.flower_name_search()}
              className="flex-1 basis-full @md/tool:basis-36"
              value={keyword}
              onValueChange={setKeyword}
            />
            <div className="flex min-w-0 items-center gap-1 @md/tool:max-w-2/3">
              <ListChoiceSelect
                label={m.match_color()}
                allLabel={m.any_match_color()}
                options={data.colors.map((tag) => ({
                  value: tag,
                  label: data.colorLabels.get(tag)!,
                }))}
                value={match}
                onChange={setMatch}
              />
              <RarityFilter data={data} value={rarity} onChange={setRarity} />
            </div>
          </div>
          <h2 className="flex shrink-0 items-baseline gap-2 type-title">
            {m.choose_flower()} <ResultCount count={candidates.length} />
          </h2>
          {selected ? (
            <div
              key={`${keyword}:${match}:${rarity}`}
              className="grid min-h-32 auto-rows-max content-start gap-1 overflow-y-auto"
            >
              {candidates.map((flower) => (
                <button
                  type="button"
                  key={flower.id}
                  aria-pressed={selected === flower}
                  onClick={() => {
                    setSelected(flower.id);
                    showResult();
                  }}
                  className="control-row flex min-w-0 items-center gap-2 rounded-2xl px-2 py-1.5 text-start focus-visible:control-focus-inset"
                >
                  <ItemSticker item={flower} />
                  <span className="min-w-0 flex-1 type-name wrap-anywhere">{flower.name}</span>
                  <FlowerMatch data={data} flower={flower} />
                </button>
              ))}
            </div>
          ) : (
            <Empty>
              <EmptyDescription>{m.no_matching_flowers()}</EmptyDescription>
              <Button
                size="sm"
                onClick={() => {
                  setKeyword("");
                  setMatch("");
                  setRarity(null);
                }}
              >
                {m.clear_search_filters()}
              </Button>
            </Empty>
          )}
        </>
      )}
    </ToolWorkspace>
  );
}
