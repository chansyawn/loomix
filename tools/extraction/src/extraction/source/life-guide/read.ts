import assert from "node:assert/strict";
import path from "node:path";
import type { GuideContent, LifeGuide, GuideInput } from "@loomix/schema/life-guide";
import type { FileHash } from "../../../workflow/hashing.ts";
import { readJson } from "../../../workflow/json.ts";
import type { FieldEvidence } from "../../evidence/domain-schema.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import type { WithImageUses } from "../../model.ts";
import type { Tables } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import { guideRows, guideText, guideVideoReferences, type GuideRecord } from "./rows.ts";
import { guideLabel } from "./text.ts";

export function readLifeGuide(
  tables: Tables,
  source: string,
  images: ReturnType<typeof imageCollector>,
) {
  const files = readJson<FileHash[]>(path.join(source, "client-files.json"));
  const { records, pages, excluded } = guideRows(tables);
  const data: WithImageUses<LifeGuide> = { categories: [], pages: [] };
  const proofs: FieldEvidence[] = [];
  const categories = new Map<number, GuideRecord>();
  const categoryConflicts: number[] = [];
  const videos = guideVideoReferences(pages, files);
  const videoIds = new Map(videos.map(({ recordId, id }) => [recordId, id]));

  for (const pair of pages) {
    const { keyboard, touch } = pair;
    const { id, categoryId, groupId, page, row } = keyboard;
    if (!categories.has(categoryId)) {
      categories.set(categoryId, keyboard);
      const use = images.configured(
        { kind: "guideCategory", id: categoryId, field: "icon" },
        keyboard.icon,
        "icon",
        [fieldSource(row, [0, 3])],
        true,
        true,
      );
      data.categories.push({ id: categoryId, name: guideLabel(keyboard.category), icon: { use } });
      proofs.push({
        entity: { collection: "lifeGuide.categories", id: categoryId },
        fieldPath: "name",
        status: "confirmed",
        reasonCode: null,
        sources: [
          fieldSource(row, [0, 2, 5, 6, 10]),
          textSource(tables, keyboard.categoryKey, keyboard.category),
        ],
        ruleId: "client.life_guide.first_article_category",
      });
    }
    const category = categories.get(categoryId)!;
    for (const entry of [keyboard, touch]) {
      if (!entry) continue;
      assert.equal(entry.icon, category.icon, `生活指南分类图标冲突 ${entry.id}`);
      if (entry.category !== category.category) categoryConflicts.push(entry.id);
    }

    const entity = { collection: "lifeGuide.pages", id };
    for (const [field, index] of [
      ["categoryId", 0],
      ["groupId", 5],
      ["page", 10],
    ] as const)
      proofs.push({
        entity,
        fieldPath: field,
        status: "confirmed",
        reasonCode: null,
        sources: [fieldSource(row, [1, index, 6, 15])],
        ruleId: "client.life_guide.group_and_order",
      });

    const text = guideText(pair, "zh-CN", (key) => tables.textmap[key]?.nameZh ?? null);
    function content(input: GuideInput): WithImageUses<GuideContent> {
      const entry = input === "touch" && touch ? touch : keyboard;
      const body = entry.bodyKey ? entry : keyboard;
      const media = entry.image || entry.video ? entry : keyboard;
      const sources = [
        fieldSource(entry.row, [1, 7, 12, 13, 14, 15]),
        textSource(tables, entry.titleKey, entry.title),
        textSource(tables, body.bodyKey, body.body!),
      ];
      if (entry !== keyboard) sources.push(fieldSource(row, [1, 5, 10, 12, 13, 14, 15]));
      proofs.push({
        entity,
        fieldPath: input,
        status: "confirmed",
        reasonCode: null,
        sources,
        ruleId: "client.life_guide.device_content",
      });
      const videoId = videoIds.get(media.id) ?? null;
      let image = null;
      if (media.image) {
        const use = images.configured(
          { kind: "guidePage", id, field: `${input}.image` },
          media.image,
          "illustration",
          [fieldSource(media.row, [1, 13, 15])],
        );
        image = { use };
      }
      return { ...text[input], videoId, image };
    }
    data.pages.push({
      id,
      categoryId,
      groupId,
      page,
      keyboard: content("keyboard"),
      touch: text.hasTouch ? content("touch") : null,
    });
  }
  return { data, proofs, records, excluded, categoryConflicts, videos };
}
