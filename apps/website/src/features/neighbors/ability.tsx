import type { Neighbor } from "@loomix/schema/neighbors";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { m } from "@/paraglide/messages.js";
import { personalGuide } from "./guides";

export function NeighborAbility({
  neighborId,
  ability,
}: {
  neighborId: number;
  ability: Neighbor["abilities"][number];
}) {
  const title = ability.name ?? m.unnamed_ability();
  return (
    <div className="grid min-w-0 gap-0.5">
      <div className="flex min-h-7 items-center gap-1">
        <span className="min-w-0 type-name wrap-anywhere">{title}</span>
        <GuideDialog subject={title} pages={personalGuide(neighborId, ability.unlockLevel)} />
      </div>
      {ability.description && <p className="text-muted-foreground">{ability.description}</p>}
      {ability.additionalRequirement && <p>{ability.additionalRequirement.description}</p>}
    </div>
  );
}
