import { m } from "@/paraglide/messages.js";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";

export function FlowerLevelHint() {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground">
      {m.starsea_flower_levels()}
      <ReferenceBadge subject={m.starsea_flower_levels()} description={m.starsea_flower_hint()} />
    </span>
  );
}
