import { RewardLink } from "@/features/entry-relations/reward-item";
import { m } from "@/paraglide/messages.js";
import type { Season } from "./data";

export function WonderTrade({ row }: { row: Season["wonderKeepsakes"][number] }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <RewardLink {...row.reward} layout="inline" />
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="type-caption text-muted-foreground">{m.redeem_cost()}</span>
        <RewardLink {...row.cost} layout="inline" />
      </div>
    </div>
  );
}
