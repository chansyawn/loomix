import { m } from "@/paraglide/messages.js";
import { useRef, useState } from "react";
import { createNameMatcher } from "@/features/name-search/matcher";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { OverflowTooltip } from "@/ui/components/overflow-text";
import { SearchInput } from "@/ui/components/search-input";
import { RarityFilter } from "./filters";
import { LookupFilters } from "./layout";
import { FlowerDyeingResults } from "./flower-dyeing-results";
import { FlowerRelation } from "./flower-relation";
import type { HairDyeingData } from "./model";
import { flowerDyeingResults } from "./query";
import { FlowerList, ResultCount } from "./recipe-materials";

export function FlowerLookup({ data }: { data: HairDyeingData }) {
  const [keyword, setKeyword] = useState("");
  const [rarity, setRarity] = useState<number | null>(null);
  const [selectedId, setSelected] = useState<number | null>(null);
  const returnFocusTo = useRef<number | null>(null);
  const selected = selectedId === null ? undefined : data.flowersById.get(selectedId);
  const matches = createNameMatcher(keyword);
  const candidates = selected
    ? []
    : data.colors.flatMap((tag) =>
        data.flowersByColor
          .get(tag)!
          .filter(
            (flower) => (rarity === null || flower.rarity === rarity) && matches(flower.name),
          ),
      );
  return (
    <>
      <LookupFilters>
        <SearchInput
          ariaLabel={m.flower_search()}
          placeholder={m.flower_name_search()}
          className="max-w-md"
          value={keyword}
          onValueChange={(value) => {
            setKeyword(value);
            setSelected(null);
          }}
        />
        <RarityFilter
          data={data}
          value={rarity}
          onChange={(value) => {
            setRarity(value);
            if (value !== null && selected?.rarity !== value) setSelected(null);
          }}
        />
      </LookupFilters>
      {selected ? (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div aria-live="polite" className="grid min-w-0 justify-items-start">
              <FlowerRelation flower={selected} />
              <span className="text-xs text-muted-foreground">
                {m.dye_matching_color()} {data.colorLabels.get(selected.tag)}
              </span>
            </div>
            <Button
              size="sm"
              autoFocus
              aria-label={m.flower_change({ name: selected.name })}
              onClick={() => {
                returnFocusTo.current = selected.id;
                setSelected(null);
              }}
            >
              {m.change_flower()}
            </Button>
          </div>
          <FlowerDyeingResults
            key={selected.id}
            heading="h2"
            flowerName={selected.name}
            results={flowerDyeingResults(data, selected, rarity)}
          />
        </>
      ) : candidates.length ? (
        <section aria-label={m.choose_flower()}>
          <h2 className="mb-2 text-xl font-semibold">
            {m.choose_flower()} <ResultCount count={candidates.length} />
          </h2>
          <FlowerList>
            {candidates.map((candidate) => (
              <li key={candidate.id} className="min-w-0">
                <OverflowTooltip>
                  <Button
                    className="h-auto w-full justify-start"
                    ref={(button) => {
                      if (button && returnFocusTo.current === candidate.id) {
                        returnFocusTo.current = null;
                        button.focus();
                      }
                    }}
                    onClick={() => setSelected(candidate.id)}
                  >
                    <FlowerRelation flower={candidate} linkToDetail={false} />
                  </Button>
                </OverflowTooltip>
              </li>
            ))}
          </FlowerList>
        </section>
      ) : (
        <Empty>
          <EmptyDescription>{m.no_matching_flowers()}</EmptyDescription>
        </Empty>
      )}
    </>
  );
}
