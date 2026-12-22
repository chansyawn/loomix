import { m } from "@/paraglide/messages.js";
import type { VignetteDetail } from "./view";

export function VignettePlacementRules({
  rules,
}: {
  rules: VignetteDetail["unassignedItemRules"];
}) {
  if (!rules.length) return null;
  return (
    <ul id="vignette-rules" aria-label={m.placement_rules()} className="mb-3 grid gap-2 card-panel">
      {rules.map(({ id, label, targets }, index) => (
        <li
          key={`${id}-${index}`}
          className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 type-body wrap-anywhere"
        >
          <span className="font-medium">{label}</span>
          {targets.length > 0 && (
            <span className="text-muted-foreground">{targets.join(m.list_separator())}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
