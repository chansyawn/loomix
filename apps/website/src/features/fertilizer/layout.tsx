import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { ToolWorkspaceLoading } from "@/features/wiki-pages/tool-workspace";
import { Skeleton } from "@/ui/components/skeleton";

export function FertilizerLayout({
  children,
  action,
  loading,
}: {
  children: ReactNode;
  action?: ReactNode;
  loading?: boolean;
}) {
  return (
    <PageFrame title={m.fertilizer_calculator()} action={action} mode="fill" loading={loading}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 pb-4">{children}</div>
    </PageFrame>
  );
}

export function FertilizerLoading() {
  return (
    <FertilizerLayout loading action={<Skeleton className="h-8 w-32" />}>
      <ToolWorkspaceLoading />
    </FertilizerLayout>
  );
}
