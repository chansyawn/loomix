import { Badge } from "@/ui/components/badge";
import { siteEvents } from "./events";
import { eventStatus } from "./model";
import { eventTime } from "./time";

export function EventList({ now }: { now: number }) {
  return (
    <section aria-labelledby="home-events" className="grid min-w-0 gap-2 wrap-anywhere">
      <h3 id="home-events" className="font-heading font-semibold">
        事件
      </h3>
      {siteEvents.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无配置事件。</p>
      ) : (
        <div className="divide-y rounded-lg border px-3">
          {siteEvents.map((event) => (
            <details key={event.id} className="py-2">
              <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2">
                {event.title} <Badge variant="secondary">{eventStatus(event, now)}</Badge>
              </summary>
              <div className="grid gap-1 pt-2 text-sm">
                <p>{eventTime(event)}（北京时间）</p>
                {event.description && <p>{event.description}</p>}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
