import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { IdSchema } from "../common/identity.ts";
import { MilestoneSchema, RewardSchema } from "../catalog/rewards.ts";
import { ItemAmountSchema } from "../catalog/recipes.ts";

const text = z.string().min(1);
const dateTime = z.iso.datetime({ offset: true });
export const SeasonCalendarSchema = z
  .strictObject({
    server: z.literal("CN"),
    startsAt: dateTime,
    endsAt: dateTime,
    purchaseEndsAt: dateTime,
    announcement: z.url({ protocol: /^https$/ }),
    passAnnouncement: z.url({ protocol: /^https$/ }),
  })
  .refine(
    ({ startsAt, endsAt, purchaseEndsAt }) =>
      Date.parse(startsAt) < Date.parse(purchaseEndsAt) &&
      Date.parse(purchaseEndsAt) <= Date.parse(endsAt),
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
  volumes: volume.array(),
});
export type ThemeSeason = z.infer<typeof ThemeSeasonSchema>;
export type SeasonCalendar = z.infer<typeof SeasonCalendarSchema>;
