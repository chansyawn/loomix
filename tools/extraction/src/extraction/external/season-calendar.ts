import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import { SeasonCalendarSchema, SeasonInvitationSchema } from "@loomix/schema/seasons";
import { digest } from "../../workflow/hashing.ts";

export const seasonCalendarFile = "external/season-calendar.json";
const sourceSchema = z.strictObject({
  seasons: z
    .strictObject({
      id: IdSchema,
      eventId: IdSchema,
      calendar: SeasonCalendarSchema,
      entryQuestTextId: z.uint32().positive().optional(),
      storyQuestTextId: z.uint32().positive().optional(),
      postSeasonInvitation: SeasonInvitationSchema.optional(),
      endReturnItemId: IdSchema.nullable(),
    })
    .array(),
});

export function parseSeasonCalendar(bytes: Uint8Array) {
  const data = sourceSchema.parse(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
  );
  const keys = new Set(data.seasons.map(({ id, calendar }) => `${calendar.server}:${id}`));
  if (keys.size !== data.seasons.length) throw new Error("同一区服的奇季日期重复");
  return { ...data, sha256: digest(bytes) };
}
export function readSeasonCalendar(source: string) {
  return parseSeasonCalendar(fs.readFileSync(path.join(source, seasonCalendarFile)));
}
export type SeasonCalendarSource = ReturnType<typeof readSeasonCalendar>;
