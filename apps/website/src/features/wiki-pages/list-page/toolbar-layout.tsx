import type { ReactNode } from "react";
import type { ListLayout } from "./layout";
import { ListLayoutToggle } from "./layout-toggle";

export function ToolbarLayout({
  title,
  layout,
  onLayoutChange,
  disabled,
  search,
  filters,
  sort,
}: {
  title: string;
  layout?: ListLayout;
  onLayoutChange?: (value: ListLayout) => void;
  disabled?: boolean;
  search: ReactNode;
  filters?: ReactNode;
  sort?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="min-w-48 flex-1 sm:max-w-sm">{search}</div>
      {filters}
      {(sort || layout) && (
        <div className="ml-auto flex flex-wrap items-center gap-2.5">
          {sort}
          {layout && (
            <ListLayoutToggle
              title={title}
              layout={layout}
              onLayoutChange={onLayoutChange}
              disabled={disabled}
            />
          )}
        </div>
      )}
    </div>
  );
}
