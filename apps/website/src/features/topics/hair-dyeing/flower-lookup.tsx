import { useState } from "react";
import { createNameMatcher } from "@/infrastructure/name-search";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { SearchInput } from "@/ui/components/search-input";
import { LookupFilters, QualityFilter } from "./filters";
import { FlowerDyeingResults } from "./flower-dyeing-results";
import { FlowerRelation } from "./flower-relation";
import type { DyeFlower, DyeingTopic } from "./model";
import { flowerChoices, flowerDyeingResults } from "./query";
import { FlowerList } from "./recipe-materials";

type FlowerSelection = { tag: string; flower: DyeFlower };

export function FlowerLookup({ data }: { data: DyeingTopic }) {
  const [keyword, setKeyword] = useState("");
  const [quality, setQuality] = useState<number | null>(null);
  const [selected, setSelected] = useState<FlowerSelection | null>(null);
  const matches = createNameMatcher(keyword);
  const candidates = selected
    ? []
    : data.colors.flatMap((tag) =>
        flowerChoices(data, tag, quality)
          .filter((flower) => matches(flower.name))
          .map((flower) => ({ flower, tag })),
      );
  return (
    <>
      <LookupFilters>
        <SearchInput
          ariaLabel="搜索花材"
          placeholder="搜索花名、拼音或首字母"
          className="max-w-md"
          value={keyword}
          onValueChange={(value) => {
            setKeyword(value);
            setSelected(null);
          }}
        />
        <QualityFilter
          data={data}
          value={quality}
          onChange={(value) => {
            setQuality(value);
            if (value !== null && selected?.flower.quality !== value) setSelected(null);
          }}
        />
      </LookupFilters>
      {selected ? (
        <>
          <div className="my-4 flex flex-wrap items-center gap-3">
            <div aria-live="polite" className="flex min-w-0 items-center">
              <FlowerRelation flower={selected.flower} />
            </div>
            <span className="text-sm text-muted-foreground">染发匹配色 · {selected.tag}</span>
            <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
              更换花材
            </Button>
          </div>
          <FlowerDyeingResults
            key={selected.flower.id}
            flowerName={selected.flower.name}
            results={flowerDyeingResults(data, selected.tag, selected.flower, quality)}
          />
        </>
      ) : candidates.length ? (
        <section aria-label="选择花材">
          <h2 className="mb-2 font-semibold">
            选择花材{" "}
            <small className="font-normal text-muted-foreground">{candidates.length} 种</small>
          </h2>
          <FlowerList>
            {candidates.map((candidate) => (
              <li key={candidate.flower.id} className="min-w-0">
                <Button
                  variant="ghost"
                  className="h-auto w-full justify-start"
                  onClick={() => setSelected(candidate)}
                >
                  <FlowerRelation flower={candidate.flower} linkToDetail={false} />
                </Button>
              </li>
            ))}
          </FlowerList>
        </section>
      ) : (
        <Empty>
          <EmptyDescription>没有匹配的花材，请更换花名或品阶。</EmptyDescription>
        </Empty>
      )}
    </>
  );
}
