import type { ResourceState } from "@/features/resources/use-resource";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";

export function PreviewStatus({ resource }: { resource?: ResourceState<unknown> }) {
  if (resource?.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="type-body text-muted-foreground">
          {m.handbook_error()}
        </p>
        <Button size="sm" onClick={resource.retry}>
          {m.retry()}
        </Button>
      </div>
    );
  return (
    <p role="status" className="type-body text-muted-foreground">
      {resource?.status === "ready" ? m.handbook_no_results() : m.loading()}
    </p>
  );
}
