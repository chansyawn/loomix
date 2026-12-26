import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ContextSchema, IdSchema, type DatasetContext } from "@loomix/schema/common";
import { gameServers, serverIds, serverOffset, type GameServer } from "@loomix/schema/game-servers";
import {
  SeasonAnnouncementsSchema,
  SeasonCalendarSchema,
  SeasonInvitationSchema,
} from "@loomix/schema/seasons";
import { digest } from "../../workflow/hashing.ts";

export const seasonCalendarFile = "external/season-calendar.json";
const instant = z.iso.datetime({ offset: true, precision: 0 });
const serverTime = z.iso.datetime({ local: true, precision: 0 }).length(19);
const servers = z.enum(serverIds).array().min(1);
const period = z.discriminatedUnion("clock", [
  z.strictObject({
    clock: z.literal("fixed"),
    servers,
    startsAt: instant,
    endsAt: instant,
    purchaseEndsAt: instant,
    passEndsAt: instant,
  }),
  z.strictObject({
    clock: z.literal("server"),
    servers,
    startsAt: serverTime,
    endsAt: serverTime,
    purchaseEndsAt: serverTime,
    passEndsAt: serverTime,
  }),
]);

const international = SeasonAnnouncementsSchema.extend({
  translations: z
    .partialRecord(ContextSchema.shape.locale.exclude(["en"]), SeasonAnnouncementsSchema.partial())
    .optional(),
});
const sourceSchema = z.strictObject({
  seasons: z
    .strictObject({
      id: IdSchema,
      eventId: IdSchema,
      calendar: z.strictObject({
        periods: period.array().min(1),
        cn: SeasonAnnouncementsSchema.optional(),
        global: international.optional(),
      }),
      entryQuestTextId: z.uint32().positive().optional(),
      storyQuestTextId: z.uint32().positive().optional(),
      postSeasonInvitation: SeasonInvitationSchema.optional(),
      endReturnItemId: IdSchema.nullable(),
      limitedTitleIds: IdSchema.array(),
    })
    .array(),
});

function serverPeriod(rule: z.infer<typeof period>, server: GameServer) {
  const offset = serverOffset(server);
  function date(value: string) {
    if (rule.clock === "server") return value + offset;
    // 固定时刻仅换算显示时区。各服当地开服的公告则直接使用该服偏移。
    const local = new Date(Date.parse(value) + gameServers[server].utcOffset * 3_600_000);
    return local.toISOString().slice(0, 19) + offset;
  }
  return {
    server,
    startsAt: date(rule.startsAt),
    endsAt: date(rule.endsAt),
    purchaseEndsAt: date(rule.purchaseEndsAt),
    passEndsAt: date(rule.passEndsAt),
  };
}

export function globalAnnouncements(
  { guide, pass, translations }: z.infer<typeof international>,
  locale: DatasetContext["locale"],
) {
  const localized = locale === "en" ? undefined : translations?.[locale];
  return { guide: localized?.guide ?? guide, pass: localized?.pass ?? pass };
}

export function parseSeasonCalendar(bytes: Uint8Array) {
  const data = sourceSchema.parse(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
  );
  const keys = new Set(data.seasons.map(({ id }) => id));
  if (keys.size !== data.seasons.length) throw new Error("奇季公告重复");
  const seasons = data.seasons.map(({ calendar, ...entry }) => {
    const { periods, cn, global } = calendar;
    return {
      ...entry,
      global,
      calendar: SeasonCalendarSchema.parse({
        periods: periods.flatMap((rule) =>
          rule.servers.map((server) => serverPeriod(rule, server)),
        ),
        ...(cn && { cn }),
        ...(global && { global: globalAnnouncements(global, "zh-CN") }),
      }),
    };
  });
  return { seasons, sha256: digest(bytes) };
}
export function readSeasonCalendar(source: string) {
  return parseSeasonCalendar(fs.readFileSync(path.join(source, seasonCalendarFile)));
}
export type SeasonCalendarSource = ReturnType<typeof readSeasonCalendar>;
