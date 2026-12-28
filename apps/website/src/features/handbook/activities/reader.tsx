import type { GuideInput } from "@loomix/schema/life-guide";
import type { GuideView, ActivitiesView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { activityGuidePages, activityLocation } from "../location";
import type { ActivitySelection } from "./model";
import { AbilityComparison } from "./abilities";
import type { CardExpansion } from "./gathering/comparison";
import { GatheringContent } from "./gathering/content";
import { HangoutRewardContent } from "./hangouts/reward-list";
import { treasureLocation } from "./hangouts/location";
import { RelatedGuides } from "../guide-links";
import { HandbookLink } from "../handbook-link";

export function ActivityReader({
  selected,
  guide,
  input,
  activities: { hangouts, abilities, gathering },
  expansion,
  onSelect,
}: {
  activities: ActivitiesView;
  selected: ActivitySelection;
  guide: GuideView;
  input: GuideInput;
  expansion: CardExpansion;
  onSelect: (selection: ActivitySelection) => void;
}) {
  const { activity } = selected;
  return (
    <div className="@container mx-auto grid max-w-184 gap-4">
      {activity === "abilities" ? (
        <AbilityComparison neighbors={abilities} />
      ) : activity === "hangouts" ? (
        <HangoutRewardContent data={hangouts} />
      ) : (
        <GatheringContent
          groups={gathering}
          selection={selected}
          expansion={expansion}
          onSelect={onSelect}
        />
      )}
      {(activity === "digging" || activity === "hangouts") && hangouts.treasure && (
        <HandbookLink
          destination={activity === "digging" ? treasureLocation() : activityLocation("digging")}
          label={
            activity === "digging"
              ? [m.handbook_hangouts(), m.hangout_treasure()].join(" · ")
              : m.handbook_digging()
          }
        />
      )}
      <RelatedGuides pages={activityGuidePages[activity]} guide={guide} input={input} />
    </div>
  );
}
