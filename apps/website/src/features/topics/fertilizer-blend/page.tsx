import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { Skeleton } from "@/ui/components/skeleton";
import type { loadFertilizerBlendTopic } from "./data";
import { BlendPanel } from "./blend-panel";
import { IngredientPicker } from "./ingredient-picker";
import {
  ingredientCount,
  selectInitialIngredient,
  setIngredientCount,
  type FertilizerBlendSearch,
  type IngredientSelection,
} from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;

export function FertilizerBlendPage({
  data,
  search = {},
}: {
  data?: Topic;
  search?: FertilizerBlendSearch;
}) {
  return (
    <article className="pt-2 pb-8" aria-busy={!data}>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">配肥计算器</h1>
      {data ? (
        <Calculator data={data} search={search} key={search.itemId ?? ""} />
      ) : (
        <Skeleton className="h-52 w-full" />
      )}
    </article>
  );
}

function Calculator({ data, search }: { data: Topic; search: FertilizerBlendSearch }) {
  const { blend, index } = data;
  const initial = selectInitialIngredient(index, search);
  const [selected, setSelected] = useState<IngredientSelection[]>(initial ? [initial] : []);
  const [level, setLevel] = useState(blend.unlockLevels.maturity);
  const count = ingredientCount(selected);
  const displayLevel = blend.levels.find((entry) => entry.level === level)?.displayLevel ?? level;
  const changeCount = (item: IngredientSelection) =>
    setSelected((current) => setIngredientCount(current, item, blend.maxIngredients));
  const levelLabel = (level: number, displayLevel: number) =>
    level > displayLevel ? `${displayLevel} 级（档位 ${level}）` : `${displayLevel} 级`;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span id="fertilizer-farming-level">种植能力</span>
        <Select
          value={level}
          onValueChange={(next) => {
            if (next !== null) setLevel(next);
          }}
        >
          <SelectTrigger aria-labelledby="fertilizer-farming-level">
            <SelectValue>{levelLabel(level, displayLevel)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {blend.levels.map((entry) => (
              <SelectItem value={entry.level} key={entry.level}>
                {levelLabel(entry.level, entry.displayLevel)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {search.itemId !== undefined && !initial && (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          这份原料无法带入，请重新选择。
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <IngredientPicker
          data={data}
          selected={selected}
          full={count >= blend.maxIngredients}
          onAdd={(itemId) =>
            changeCount({
              itemId,
              count: (selected.find((entry) => entry.itemId === itemId)?.count ?? 0) + 1,
            })
          }
        />
        <BlendPanel
          data={data}
          selected={selected}
          level={level}
          displayLevel={displayLevel}
          count={count}
          onChange={changeCount}
          onClear={() => setSelected([])}
        />
      </div>
    </>
  );
}
