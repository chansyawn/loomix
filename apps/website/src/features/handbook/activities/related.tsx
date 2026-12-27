import { m } from "@/paraglide/messages.js";
import { HandbookLink } from "../handbook-link";
import { activityLocation, relatedLocation } from "../location";
import { activityLabels, relatedActivities } from "./model";

export function RelatedActivities({ page }: { page: number }) {
  const activities = relatedActivities(page);
  if (!activities.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <h3 className="type-caption text-muted-foreground">{m.handbook_related_activities()}</h3>
      {activities.map((activity) => (
        <HandbookLink
          key={activity}
          destination={relatedLocation(activityLocation(activity))}
          label={activityLabels[activity]()}
        />
      ))}
    </div>
  );
}
