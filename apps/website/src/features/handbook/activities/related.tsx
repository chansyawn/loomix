import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { activityLocation, relatedLocation } from "../location";
import { activityLabels, relatedActivities } from "./model";

const linkStyle =
  "control-row -mx-2 flex min-h-9 w-fit max-w-full items-center gap-1 rounded-lg px-2 py-1 wrap-anywhere link-label focus-visible:control-focus-inset";

export function RelatedActivities({ page }: { page: number }) {
  const activities = relatedActivities(page);
  if (!activities.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <h3 className="type-caption text-muted-foreground">{m.handbook_related_activities()}</h3>
      {activities.map((activity) => (
        <Link key={activity} {...relatedLocation(activityLocation(activity))} className={linkStyle}>
          {activityLabels[activity]()} <ChevronRightIcon className="size-4 shrink-0" aria-hidden />
        </Link>
      ))}
    </div>
  );
}
