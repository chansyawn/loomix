import { z } from "zod";

const fields = {
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().optional(),
};
const timestamp = z.iso
  .datetime({ offset: true })
  .refine((value) => Number.isFinite(Date.parse(value)));
const eventSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...fields, kind: z.literal("point"), at: timestamp }),
  z.strictObject({
    ...fields,
    kind: z.literal("interval"),
    startsAt: timestamp,
    endsAt: timestamp,
  }),
]);

export type SiteEvent = z.infer<typeof eventSchema>;

export function eventStart(event: SiteEvent) {
  return Date.parse(event.kind === "point" ? event.at : event.startsAt);
}

export function parseEvents(input: unknown): SiteEvent[] {
  const events = eventSchema.array().parse(input);
  const ids = new Set<string>();
  for (const event of events) {
    if (ids.has(event.id)) throw new Error(`事件 ID 重复：${event.id}`);
    ids.add(event.id);
    if (event.kind === "interval" && Date.parse(event.endsAt) <= eventStart(event)) {
      throw new Error(`事件结束必须晚于开始：${event.id}`);
    }
  }
  return events.sort(
    (left, right) => eventStart(left) - eventStart(right) || left.id.localeCompare(right.id),
  );
}

export function eventStatus(event: SiteEvent, now: number) {
  if (event.kind === "point") return now < eventStart(event) ? "即将发生" : "已发生";
  if (now < eventStart(event)) return "即将开始";
  return now < Date.parse(event.endsAt) ? "进行中" : "已结束";
}
