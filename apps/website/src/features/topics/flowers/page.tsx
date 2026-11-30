import { FlowerHybridization } from "@/features/plants/flower-hybridization";
import type { FlowerHybridizationSeries } from "@/features/plants/model";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { Empty, EmptyHeader, EmptyTitle } from "@/ui/components/empty";
import { selectedFlowerSeries } from "./search";

export function FlowersPage({
  series,
  selectedId,
  onSelect,
}: {
  series?: FlowerHybridizationSeries[];
  selectedId?: number;
  onSelect?: (id: number) => void;
}) {
  const selected = series && selectedFlowerSeries(series, selectedId);
  return (
    <article
      aria-label="花卉"
      aria-busy={!series}
      className="flex min-w-0 flex-col gap-4 pt-2 pb-8"
    >
      <h1 className="text-3xl font-semibold tracking-tight">花卉</h1>
      {!series ? (
        <>
          <span role="status" className="sr-only">
            正在加载花卉杂交配方
          </span>
          <div aria-hidden="true" className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-16" />
            ))}
          </div>
          <div aria-hidden="true" className="min-w-0 rounded-xl border p-2">
            <div className="flex justify-end gap-1">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="size-8" />
              ))}
            </div>
            <div className="grid min-h-45 place-content-evenly justify-items-center gap-4 py-4">
              {[3, 2, 1].map((count) => (
                <div key={count} className="flex gap-3">
                  {Array.from({ length: count }, (_, index) => (
                    <Skeleton key={index} className="h-12 w-16 sm:w-24" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : selected ? (
        <>
          <div role="group" aria-label="花卉品种" className="flex flex-wrap gap-2">
            {series.map((group) => (
              <Button
                key={group.id}
                type="button"
                variant={group.id === selected.id ? "default" : "outline"}
                aria-pressed={group.id === selected.id}
                onClick={() => onSelect?.(group.id)}
              >
                {group.name}
              </Button>
            ))}
          </div>
          <FlowerHybridization series={[selected]} />
        </>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>暂无花卉杂交配方</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </article>
  );
}
