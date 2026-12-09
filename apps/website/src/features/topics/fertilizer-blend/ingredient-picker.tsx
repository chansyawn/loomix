import { useState } from "react";
import { QualityBadge } from "@/features/omnidex/quality";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Input } from "@/ui/components/input";
import type { loadFertilizerBlendTopic } from "./data";
import type { IngredientSelection } from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;
const increment = 60;

export function IngredientPicker({
  data,
  selected,
  full,
  onAdd,
}: {
  data: Topic;
  selected: readonly IngredientSelection[];
  full: boolean;
  onAdd: (itemId: number) => void;
}) {
  const { index, items } = data;
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(increment);
  const results = [...items.values()].filter(({ name }) => name.includes(query.trim()));
  const counts = new Map(selected.map(({ itemId, count }) => [itemId, count]));
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4" aria-labelledby="fertilizer-picker">
      <h2 className="mb-3 text-lg font-semibold" id="fertilizer-picker">
        选择原料
      </h2>
      <Input
        type="search"
        placeholder="搜索原料名称"
        aria-label="搜索原料"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setVisible(increment);
        }}
      />
      {results.length ? (
        <ul className="mt-3 grid max-h-96 grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2 overflow-y-auto overscroll-contain lg:max-h-128">
          {results.slice(0, visible).map((source) => {
            const count = counts.get(source.id);
            const rank = index.ingredients.get(source.id)?.rank;
            return (
              <li className="min-w-0" key={source.id}>
                <button
                  type="button"
                  className="relative flex w-full flex-col items-center gap-1 rounded-xl p-2 text-xs hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  disabled={full}
                  aria-label={`加入${source.name}`}
                  onClick={() => onAdd(source.id)}
                >
                  <ResourceImage
                    image={source.image}
                    alt=""
                    variant="thumbnail"
                    className="size-12 shrink-0 rounded-lg bg-muted"
                  />
                  <span className="line-clamp-2 w-full text-center">{source.name}</span>
                  {rank !== undefined && <QualityBadge quality={rank} />}
                  {count ? (
                    <span className="absolute top-1 right-1 rounded-full bg-primary px-1.5 text-[0.7rem] text-primary-foreground tabular-nums">
                      {count}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">没有找到匹配的原料。</p>
      )}
      {visible < results.length && (
        <Button
          variant="ghost"
          className="mt-2"
          onClick={() => setVisible((value) => value + increment)}
        >
          显示更多原料
        </Button>
      )}
    </section>
  );
}
