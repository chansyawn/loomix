import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { ConceptIcon } from "@/features/omnidex/display/concept-icon";
import type { DishItem } from "./model";

function effectMetadata(effect: NonNullable<DishItem["effects"]>[number]): string[] {
  return [
    effect.level === null ? null : m.effect_rank({ level: effect.level }),
    effect.uses === null ? null : m.effect_uses({ count: effect.uses }),
    effect.durationSeconds === null ? null : m.effect_duration({ seconds: effect.durationSeconds }),
  ].filter((value) => value !== null);
}

export function DishEffects({ effects }: { effects: DishItem["effects"] }) {
  if (!effects?.length) return null;
  return (
    <ul className="grid gap-3">
      {effects.map((effect, index) => {
        const metadata = effectMetadata(effect);
        return (
          <li key={`${effect.effectId}-${index}`} className="grid">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 py-1 tabular-nums">
              <ConceptIcon icon={effect.icon} />
              <span className="font-medium">{effect.name || m.effect_unnamed()}</span>
              {metadata.map((value) => (
                <Badge key={value} variant="secondary" className="h-6">
                  {value}
                </Badge>
              ))}
            </div>
            <p className="text-sm/6 whitespace-pre-line text-muted-foreground">
              {effect.description || m.effect_unknown()}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
