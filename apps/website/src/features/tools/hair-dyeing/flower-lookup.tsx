import { useRef, useState } from "react";
import { createNameMatcher } from "@/features/name-search/matcher";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { SearchInput } from "@/ui/components/search-input";
import { LookupFilters, QualityFilter } from "@/features/tools/hair-dyeing/filters";
import { FlowerDyeingResults } from "@/features/tools/hair-dyeing/flower-dyeing-results";
import { FlowerRelation } from "@/features/tools/hair-dyeing/flower-relation";
import type { DyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { flowerDyeingResults } from "@loomix/schema/website-views/tools/hair-dyeing/query";
import { FlowerList, ResultCount } from "@/features/tools/hair-dyeing/recipe-materials";

export function FlowerLookup({ data }: { data: DyeingTool }) {
  const [keyword, setKeyword] = useState("");
  const [quality, setQuality] = useState<number | null>(null);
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
            (flower) => (quality === null || flower.quality === quality) && matches(flower.name),
          ),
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
            if (value !== null && selected?.quality !== value) setSelected(null);
          }}
        />
      </LookupFilters>
      {selected ? (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div aria-live="polite" className="grid min-w-0 justify-items-start">
              <FlowerRelation flower={selected} />
              <span className="text-xs text-muted-foreground">染发匹配色 · {selected.tag}</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              autoFocus
              aria-label={`更换花材，当前为${selected.name}`}
              onClick={() => {
                returnFocusTo.current = selected.id;
                setSelected(null);
              }}
            >
              更换花材
            </Button>
          </div>
          <FlowerDyeingResults
            key={selected.id}
            heading="h2"
            flowerName={selected.name}
            results={flowerDyeingResults(data, selected, quality)}
          />
        </>
      ) : candidates.length ? (
        <section aria-label="选择花材">
          <h2 className="mb-2 text-xl font-semibold">
            选择花材 <ResultCount count={candidates.length} />
          </h2>
          <FlowerList>
            {candidates.map((candidate) => (
              <li key={candidate.id} className="min-w-0">
                <Button
                  variant="ghost"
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
