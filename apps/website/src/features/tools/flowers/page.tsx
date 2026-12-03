import { flowersItem } from "@/features/tools/navigation";
import { FlowerHybridization } from "@/features/omnidex/plants/flower-hybridization";
import type { FlowerHybridizationSeries } from "@loomix/schema/website-views/omnidex/plants/model";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { Empty, EmptyHeader, EmptyTitle } from "@/ui/components/empty";
import { selectedFlowerSeries } from "@/features/tools/flowers/search";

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
      aria-label={flowersItem.title}
      aria-busy={!series}
      className="flex min-w-0 flex-col gap-4 pt-2 pb-8"
    >
      <h1 className="text-3xl font-semibold tracking-tight">{flowersItem.title}</h1>
      {!series ? (
        <>
          <span role="status" className="sr-only">
            正在加载花卉杂交配方
          </span>
          <Skeleton aria-hidden="true" className="h-72 w-full" />
        </>
      ) : selected ? (
        <>
          <div role="group" aria-label="花卉品种" className="flex flex-wrap gap-2">
            {series.map((group) => (
              <Button
                key={group.id}
                type="button"
                variant={group.id === selected.id ? "default" : "ghost"}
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
