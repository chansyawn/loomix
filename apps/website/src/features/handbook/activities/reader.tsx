import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView, ActivitiesView } from "@loomix/schema/website-resources";
import { activityGuidePages } from "../location";
import type { ActivitySelection } from "./model";
import { AbilityComparison } from "./abilities";
import type { CardExpansion } from "./gathering/comparison";
import { GatheringContent } from "./gathering/content";
import { HangoutRewardContent } from "./hangouts/reward-list";
import { RelatedGuides } from "../guide-links";

export function ActivityReader({
  selected,
  guide,
  input,
  activities: { hangouts, abilities, gathering },
  expansion,
  onClearDrop,
}: {
  activities: ActivitiesView;
  selected: ActivitySelection;
  guide: GuideView;
  input: GuideInput;
  expansion: CardExpansion;
  onClearDrop: () => void;
}) {
  const { activity } = selected;
  return (
    <div className="@container grid gap-4">
      {activity === "abilities" ? (
        <AbilityComparison neighbors={abilities} />
      ) : activity === "hangouts" ? (
        <HangoutRewardContent data={hangouts} />
      ) : (
        <GatheringContent
          groups={gathering}
          selection={selected}
          expansion={expansion}
          onClearDrop={onClearDrop}
        />
      )}
      <RelatedGuides pages={activityGuidePages[activity]} guide={guide} input={input} />
    </div>
  );
}
