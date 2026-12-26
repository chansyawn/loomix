import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { IdSchema } from "../common/identity.ts";
import { gameServers, serverIds, serverOffset } from "../common/game-servers.ts";
import { MilestoneSchema, RewardSchema } from "../catalog/rewards.ts";
import { ItemAmountSchema } from "../catalog/recipes.ts";

const text = z.string().min(1);
const dateTime = z.iso.datetime({ offset: true, precision: 0 });
const url = z.url({ protocol: /^https$/ });
export const SeasonAnnouncementsSchema = z.strictObject({ guide: url, pass: url });

const period = z
  .strictObject({
    server: z.enum(serverIds),
    startsAt: dateTime,
    endsAt: dateTime,
    purchaseEndsAt: dateTime,
    passEndsAt: dateTime,
  })
  .refine(
    ({ server, startsAt, endsAt, purchaseEndsAt, passEndsAt }) =>
      [startsAt, endsAt, purchaseEndsAt, passEndsAt].every((value) =>
        value.endsWith(serverOffset(server)),
      ) &&
      startsAt < purchaseEndsAt &&
      purchaseEndsAt <= passEndsAt &&
      passEndsAt <= endsAt,
    "Season dates must use the server offset and follow the announced order",
  );
export const SeasonCalendarSchema = z
  .strictObject({
    periods: period
      .array()
      .min(1)
      .describe(
        "Confirmed times in each server's fixed UTC offset. End times include the last second. Omitted servers have no confirmed schedule.",
      ),
    cn: SeasonAnnouncementsSchema.optional(),
    global: SeasonAnnouncementsSchema.optional(),
  })
  .refine(
    ({ periods }) => new Set(periods.map(({ server }) => server)).size === periods.length,
    "Duplicate season schedule for a server",
  )
  .refine(
    (calendar) => calendar.periods.every(({ server }) => calendar[gameServers[server].region]),
    "Missing official sources for a scheduled region",
  );
export const SeasonInvitationSchema = z.strictObject({
  encounters: z.int().positive(),
  bondLevel: z.int().positive(),
});
const chapter = z.strictObject({
  id: IdSchema,
  name: text,
  summary: text,
  cover: ImageRefSchema.nullable(),
});
const volume = z.strictObject({
  id: IdSchema,
  name: text,
  summary: text,
  chapters: chapter.array().min(1),
});
export const ThemeSeasonSchema = z.strictObject({
  id: IdSchema,
  eventId: IdSchema,
  name: text,
  subtitle: text,
  image: ImageRefSchema.nullable().describe("Main menu icon for this season."),
  markImage: ImageRefSchema.nullable().describe("Season mark for associated entries."),
  calendar: SeasonCalendarSchema.nullable(),
  entryQuest: text.nullable().describe("Quest required to enter the event, when confirmed."),
  storyQuest: text.nullable().describe("Quest required to start the season story, when confirmed."),
  postSeasonInvitation: SeasonInvitationSchema.nullable().describe(
    "Requirements to meet before the season ends to keep inviting its neighbors.",
  ),
  neighborIds: IdSchema.array().describe("References neighbors.neighbors[].id."),
  regionId: IdSchema.describe("References starsea.regions[].id."),
  creatureIds: IdSchema.array().describe("Event-linked creatures in catalog.items[].id."),
  collectionIds: IdSchema.array().describe("Event-linked series in catalog.collections[].id."),
  currencyItemId: IdSchema,
  bellItemId: IdSchema.describe(
    "Currency for wonder keepsakes. Its use does not imply season exclusivity.",
  ),
  endReturnItemId: IdSchema.nullable().describe(
    "Item granted for remaining season currency after the event. No conversion rate is implied.",
  ),
  passDescription: text,
  wonderPassRewards: RewardSchema.array(),
  dailyPassRewards: RewardSchema.array(),
  wonderKeepsakes: z
    .strictObject({
      id: IdSchema,
      cost: ItemAmountSchema,
      reward: RewardSchema,
    })
    .array(),
  milestones: MilestoneSchema.array(),
  limitedTitleIds: IdSchema.array().describe(
    "Title rewards in this season's milestones that require completing the collection before the season ends. References catalog.rewardDisplays[].id.",
  ),
  volumes: volume.array(),
});
export type ThemeSeason = z.infer<typeof ThemeSeasonSchema>;
export type SeasonCalendar = z.infer<typeof SeasonCalendarSchema>;
export type SeasonPeriod = z.infer<typeof period>;
