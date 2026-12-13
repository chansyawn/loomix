import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { Skeleton } from "@/ui/components/skeleton";

export function FertilizerLayout({
  children,
  loading,
}: {
  children: ReactNode;
  loading?: boolean;
}) {
  return (
    <PageFrame title={m.fertilizer_calculator()} mode="fill" loading={loading}>
      <div className="flex min-h-0 shrink-0 flex-col gap-4 pb-4 @min-[56rem]/page:flex-1">
        {children}
      </div>
    </PageFrame>
  );
}

export function FertilizerColumns({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 shrink-0 gap-4 @min-[56rem]/page:min-h-128 @min-[56rem]/page:flex-1 @min-[56rem]/page:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @min-[56rem]/page:grid-rows-1">
      {children}
    </div>
  );
}

export function FertilizerLoading() {
  return (
    <FertilizerLayout loading>
      <FertilizerColumns>
        <Skeleton className="@max-[56rem]/page:h-[min(36rem,70dvh)] @max-[56rem]/page:min-h-80" />
        <div className="grid content-start gap-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-52" />
        </div>
      </FertilizerColumns>
    </FertilizerLayout>
  );
}
