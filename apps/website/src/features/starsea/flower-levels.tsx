import { m } from "@/paraglide/messages.js";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { referenceNotes } from "@/features/wiki-pages/reference-notes";

export function FlowerLevelHint() {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground">
      {m.starsea_flower_levels()}
      <ReferenceBadge subject={m.starsea_flower_levels()} note={referenceNotes.isletFlowers()} />
    </span>
  );
}
