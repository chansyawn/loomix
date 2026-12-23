import { useState } from "react";
import { XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { SearchInput } from "@/ui/components/search-input";
import type { DyeGroup, HairDyeingData, MatchedFlower } from "./model";
import { ResultCount } from "./palette";
import { FlowerChoice, revealSelection } from "./recipe-materials";
import { flowerChoices, type DyeSelection, type FlowerSlot } from "./selection";

export function FlowerPicker({
  data,
  selection,
  slot,
  target,
  onClearTarget,
  onChoose,
}: {
  data: HairDyeingData;
  selection: DyeSelection;
  slot: FlowerSlot;
  target?: DyeGroup;
  onClearTarget: () => void;
  onChoose: (flower: MatchedFlower) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const other = slot === "first" ? selection.second : selection.first;
  const options = flowerChoices(data, keyword, other, target?.id);
  return (
    <>
      <div className="flex shrink-0 items-center gap-2">
        <SearchInput
          className="min-w-0 flex-1"
          ariaLabel={m.flower_search()}
          placeholder={m.flower_name_search()}
          value={keyword}
          onValueChange={setKeyword}
        />
        <ResultCount count={options.length} />
      </div>
      {target && (
        <Badge
          render={
            <button
              type="button"
              onClick={onClearTarget}
              aria-label={m.remove_filter({ label: target.name })}
            />
          }
        >
          {m.dye_group_recipe({ name: target.name })} <XIcon aria-hidden="true" />
        </Badge>
      )}
      {options.length ? (
        <div
          ref={keyword ? undefined : revealSelection}
          className="relative grid min-h-40 flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-1 overflow-y-auto"
          key={keyword}
        >
          {options.map(({ flower, disabled }) => (
            <FlowerChoice
              key={flower.id}
              data={data}
              flower={flower}
              selected={flower.id === selection[slot]?.id}
              disabled={disabled}
              onSelect={() => onChoose(flower)}
            />
          ))}
        </div>
      ) : (
        <Empty>
          <EmptyDescription>{m.no_matching_flowers()}</EmptyDescription>
          <Button
            size="sm"
            onClick={() => {
              setKeyword("");
              onClearTarget();
            }}
          >
            {m.clear_search_filters()}
          </Button>
        </Empty>
      )}
    </>
  );
}
