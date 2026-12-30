import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { createIssueCollector, HashSchema, IdSchema } from "../common/identity.ts";

const span = z.strictObject({
  text: z.string().min(1),
  key: z.literal(true).optional(),
  highlight: z.literal(true).optional(),
  italic: z.literal(true).optional(),
});

const content = z.strictObject({
  title: z.string().min(1),
  body: span.array().min(1),
  image: ImageRefSchema.nullable(),
  video: HashSchema.nullable().describe(
    "Source video SHA-256. Matches assetId in the release's video-inventory.json.",
  ),
});

export const LifeGuideSchema = z.strictObject({
  categories: z
    .strictObject({
      id: IdSchema,
      name: z.string().min(1),
      icon: ImageRefSchema,
    })
    .array(),
  pages: z
    .strictObject({
      id: IdSchema,
      categoryId: IdSchema.describe("References lifeGuide.categories[].id."),
      groupId: IdSchema.describe("Identifies an article within its category."),
      page: IdSchema.describe("One-based page number within this article."),
      keyboard: content,
      touch: content
        .nullable()
        .describe("Touch instructions for this language. Use keyboard when null."),
    })
    .array(),
});

export type LifeGuide = z.infer<typeof LifeGuideSchema>;
export type GuidePage = LifeGuide["pages"][number];
export type GuideContent = GuidePage["keyboard"];
export type GuideInput = "keyboard" | "touch";

export function validateLifeGuide({ categories, pages }: LifeGuide) {
  const { issues, issue, unique } = createIssueCollector("invalid_guide", ["lifeGuide"]);
  unique(categories, (category) => category.id, ["categories"]);
  unique(pages, (page) => page.id, ["pages"]);
  const used = new Set<number>();
  const groups = new Set<string>();
  const ids = new Set(categories.map(({ id }) => id));
  pages.forEach(({ categoryId, groupId, page }, index) => {
    const path = ["pages", index];
    if (!ids.has(categoryId)) issue(path, `Unknown category ${categoryId}`);
    used.add(categoryId);
    const previous = pages[index - 1];
    const key = `${categoryId}/${groupId}`;
    const sameGroup = previous?.categoryId === categoryId && previous.groupId === groupId;
    if (page !== (sameGroup ? previous.page + 1 : 1) || (!sameGroup && groups.has(key)))
      issue(path, `Non-contiguous guide pages ${key}`);
    groups.add(key);
  });
  categories.forEach(({ id }, index) => {
    if (!used.has(id)) issue(["categories", index], `Empty category ${id}`);
  });
  return issues;
}
