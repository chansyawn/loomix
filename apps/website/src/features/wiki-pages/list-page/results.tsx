import type { ComponentProps, ReactNode } from "react";
import type { CardSize, GridLayout } from "./grid-layout";
import type { ListLayout } from "./layout";
import { ListTable } from "./table";
import { CardGrid, VirtualGrid } from "./virtual-grid";

export function ListResults<T extends object>({
  layout,
  grid,
  virtualCardSize,
  renderCard,
  empty,
  ...table
}: ComponentProps<typeof ListTable<T>> & {
  layout: ListLayout;
  grid: GridLayout;
  virtualCardSize?: CardSize;
  renderCard: (row: T) => ReactNode;
  empty: ReactNode;
}) {
  if (table.rows.length === 0) return empty;
  if (layout === "table") return <ListTable {...table} />;
  if (virtualCardSize)
    return (
      <VirtualGrid
        key={table.resultKey}
        rows={table.rows}
        getKey={table.getRowId}
        renderCard={renderCard}
        layout={grid}
        cardSize={virtualCardSize}
      />
    );

  return (
    <CardGrid rows={table.rows} layout={grid} getKey={table.getRowId} renderCard={renderCard} />
  );
}
