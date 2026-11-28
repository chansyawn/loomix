import type { ReactNode } from "react";

export function RecipeLayout({ face, children }: { face: ReactNode; children: ReactNode }) {
  return (
    <div className="@container/recipes min-w-0">
      <div className="grid grid-cols-1 items-start gap-3 @min-[26rem]/recipes:grid-cols-[7.5rem_minmax(0,1fr)] @min-[26rem]/recipes:gap-4">
        <div className="mx-auto grid w-full max-w-30 gap-3 @min-[26rem]/recipes:mx-0">{face}</div>
        <div className="flex min-w-0 flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}
