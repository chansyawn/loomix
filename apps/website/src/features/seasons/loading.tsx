import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { PageFrame } from "@/features/wiki-pages/page-frame";

export function SeasonsLoading() {
  return (
    <PageFrame title={m.nav_seasons()} heading={<Skeleton className="mb-3 h-16 w-full" />} loading>
      <Skeleton className="mb-5 h-10 w-full max-w-md" />
      <div className="grid gap-4 @3xl/page:grid-cols-[1.45fr_1fr]">
        <Skeleton className="h-52" />
        <Skeleton className="h-28 @3xl/page:h-52" />
      </div>
    </PageFrame>
  );
}
