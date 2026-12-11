import path from "node:path";
import { FIELD_EVIDENCE_FILE } from "../../extraction/files.ts";
import { groupBy } from "../../workflow/group-by.ts";
import { readJson } from "../../workflow/json.ts";
import { loadClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import type { FieldEvidenceReport } from "../../extraction/evidence/domain-schema.ts";
import type { Dataset } from "@loomix/schema/dataset";
import type { GameplayTag } from "@loomix/schema/gameplay-tags";
import { profile } from "../../profile.ts";
import type { FieldEvidence } from "../../extraction/evidence/domain-schema.ts";
import { Tables, hashTextKey } from "../../extraction/source/decode/tables.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import { clientTranslation, type TranslationLocale } from "./text.ts";
import { vignetteFields, vignetteTables } from "../../extraction/source/vignettes/profile.ts";

export function createDatasetProjection(
  dataset: Dataset,
  tables: Tables,
  evidence: readonly FieldEvidence[],
  tagSources: (id: GameplayTag["id"]) => readonly { kind: string; rowOffset?: number }[],
) {
  const translations = clientTranslation(tables, evidence);
  const tagRows = new Map(Object.values(tables.textmap).map((entry) => [entry.rowOffset, entry]));
  const villagerRows = tables.byId(profile.roots.neighborsNpc);
  const npcStoryRows = groupBy(
    tables.rows(profile.roots.neighborStories),
    (row) => `${tables.uint(row, 0)}/${tables.uint(row, 1)}`,
  );
  const npcStarRows = groupBy(tables.rows(profile.roots.neighborStars), (row) =>
    tables.uint(row, 5),
  );
  const fallbackIds = new Set(dataset.vignettes.fallbackItems.map(({ id }) => id));
  const fallbackRows = tables.byId(profile.roots.items, (row) => tables.uint(row, 1), fallbackIds);
  const styleRows = tables.byId(profile.starsea.iconStyles);
  const vignetteRuleRows = tables.byId(vignetteTables.rules);
  const isletRows = tables.byId(profile.starsea.islets);
  const regionRows = tables.byId(profile.starsea.regions);
  const galaxyRows = tables.byId(profile.starsea.galaxies);

  return function project(locale: TranslationLocale) {
    const furnitureTypeLabels: Record<string, string> = {};
    const result = structuredClone(dataset);
    function required(value: string | null | undefined, address: string): string {
      if (!value) throw new Error(`缺少 ${locale} 资料译文：${address}`);
      return value;
    }
    function field(collection: string, id: number | string, name: string, original: string) {
      const entry = translations.find(collection, id, name, original);
      return plainText(translations.localized(entry, locale));
    }
    function name(collection: string, record: { id: number | string; name: string }) {
      record.name = required(
        field(collection, record.id, "name", record.name),
        `${collection}/${record.id}/name`,
      );
    }
    function description(collection: string, record: { id: number; description: string | null }) {
      if (record.description)
        record.description = field(collection, record.id, "description", record.description);
    }
    function localizedHints(collection: string, id: number, hints: string[] | null) {
      if (!hints) return null;
      const values = new Set(
        hints.flatMap((original) => field(collection, id, "acquisitionHints", original) ?? []),
      );
      return values.size ? [...values] : null;
    }
    for (const item of result.catalog.items) {
      name("catalog.items", item);
      if ("acquisitionHints" in item)
        item.acquisitionHints = localizedHints("catalog.items", item.id, item.acquisitionHints);
      if (item.kind === "neighborOutfit" && item.description) {
        const source = translations
          .sources("catalog.items", item.id, "description")
          .find((value) => value.table === profile.roots.ui && value.fields.includes(27));
        item.description = plainText(
          translations.localized(source && translations.tableText(source.rowOffset, 27), locale),
        );
      } else description("catalog.items", item);
    }
    for (const item of result.catalog.items) {
      if (item.kind !== "furniture" || !item.furnitureCategory) continue;
      const type = item.furnitureCategory;
      if (furnitureTypeLabels[type]) continue;
      for (const source of translations.sources("catalog.items", item.id, "furnitureCategory")) {
        if (
          source.table === profile.roots.textmap ||
          !source.fields.includes(2) ||
          !source.fields.includes(4)
        )
          continue;
        const prefix = translations.tableText(source.rowOffset, 2);
        const label = translations.tableText(source.rowOffset, 4);
        if (!prefix || !label || `${prefix.nameZh}·${label.nameZh}` !== type) continue;
        const a = required(translations.localized(prefix, locale), `furniture.type/${type}/prefix`);
        const b = required(translations.localized(label, locale), `furniture.type/${type}/label`);
        furnitureTypeLabels[type] = `${a} · ${b}`;
        break;
      }
      required(furnitureTypeLabels[type], `furniture.type/${type}`);
    }
    for (const collection of result.catalog.collections) {
      name("catalog.collections", collection);
      if (collection.acquisitionHints !== undefined)
        collection.acquisitionHints = localizedHints(
          "catalog.collections",
          collection.id,
          collection.acquisitionHints,
        );
      description("catalog.collections", collection);
    }
    for (const shop of result.catalog.shops) {
      const source = translations
        .sources("catalog.shops", shop.id, "name")
        .find((value) => value.table === profile.roots.textmap);
      shop.name = required(
        translations.localized(source && tagRows.get(source.rowOffset), locale),
        `catalog.shops/${shop.id}/name`,
      );
    }
    for (const tag of result.gameplayTags.tags) {
      if (!tag.displayName) continue;
      const source = tagSources(tag.id).find(
        (value) => value.kind === "table" && value.rowOffset !== undefined,
      );
      tag.displayName = required(
        translations.localized(
          source?.rowOffset === undefined ? undefined : tagRows.get(source.rowOffset),
          locale,
        ),
        `gameplayTags/${tag.id}/displayName`,
      );
    }
    for (const unlock of result.neighbors.commonUnlocks) {
      if (unlock.name)
        unlock.name = field("neighbors.commonUnlocks", unlock.unlockLevel, "name", unlock.name);
      if (unlock.description)
        unlock.description = field(
          "neighbors.commonUnlocks",
          unlock.unlockLevel,
          "description",
          unlock.description,
        );
    }
    for (const neighbor of result.neighbors.neighbors) {
      const row = villagerRows.get(neighbor.id);
      neighbor.name = required(
        translations.localized(row && translations.tableText(row.rowOffset, 1), locale),
        `neighbors/${neighbor.id}/name`,
      );
    }
    for (const neighbor of result.neighbors.neighbors) {
      const collection = "neighbors.neighbors";
      const localized = (key: string, original: string | null) =>
        original && field(collection, neighbor.id, key, original);
      neighbor.profile.nickname = localized("profile.nickname", neighbor.profile.nickname);
      for (const star of neighbor.stars) {
        const row = npcStarRows
          .get(neighbor.id)
          ?.find(
            (candidate) =>
              tables.text(candidate, 6) === star.name && tables.text(candidate, 1) === star.galaxy,
          );
        if (row) {
          star.name = required(
            translations.localized(translations.tableText(row.rowOffset, 6), locale),
            `neighbors/${neighbor.id}/star`,
          );
          star.galaxy = translations.localized(translations.tableText(row.rowOffset, 1), locale);
        }
      }
      for (const story of neighbor.stories) {
        const rows = npcStoryRows.get(`${neighbor.id}/${story.chapter}`) ?? [];
        const title = rows.find((row) => tables.text(row, 2) === story.title);
        story.title = required(
          translations.localized(title && translations.tableText(title.rowOffset, 2), locale),
          `neighbors/${neighbor.id}/stories/${story.chapter}/title`,
        );
        const bySequence = new Map(rows.map((row) => [tables.uint(row, 3), row]));
        for (const [index, paragraph] of story.paragraphs.entries()) {
          if (!paragraph.text) continue;
          const row = bySequence.get(index + 1);
          paragraph.text = required(
            translations.localized(row && translations.tableText(row.rowOffset, 4), locale),
            `neighbors/${neighbor.id}/stories/${story.chapter}/${index + 1}`,
          );
        }
      }
      for (const [index, ability] of neighbor.abilities.entries()) {
        ability.name = localized(`abilities.${index}.name`, ability.name);
        ability.description = localized(`abilities.${index}.description`, ability.description);
      }
      for (const [index, upgrade] of neighbor.upgrades.entries())
        upgrade.memoTitle =
          localized(`upgrades.${index}.memoTitle`, upgrade.memoTitle) ?? upgrade.memoTitle;
      for (const [index, stage] of (neighbor.house?.stages ?? []).entries()) {
        stage.name = localized(`house.stages.${index}.name`, stage.name) ?? stage.name;
        stage.description = localized(`house.stages.${index}.description`, stage.description);
      }
    }
    for (const style of result.starsea.iconStyles) {
      const row = styleRows.get(style.id);
      style.name = required(
        translations.localized(row && translations.tableText(row.rowOffset, 1), locale),
        `starsea.iconStyles/${style.id}/name`,
      );
    }
    for (const region of result.starsea.regions) {
      const row = regionRows.get(region.id);
      const galaxy = row && galaxyRows.get(tables.uint(row, 1));
      const unlockKey = tables.string(row, 9);
      region.unlockTip = unlockKey
        ? translations.localized(tables.textmap[hashTextKey(unlockKey)], locale)
        : null;
      region.name = required(
        translations.localized(row && translations.tableText(row.rowOffset, 4), locale),
        `starsea.regions/${region.id}/name`,
      );
      region.galaxyName = required(
        translations.localized(galaxy && translations.tableText(galaxy.rowOffset, 1), locale),
        `starsea.regions/${region.id}/galaxyName`,
      );
    }
    for (const islet of result.starsea.islets) {
      const row = isletRows.get(islet.id);
      islet.name = required(
        translations.localized(row && translations.tableText(row.rowOffset, 1), locale),
        `starsea.islets/${islet.id}/name`,
      );
    }
    for (const fallback of result.vignettes.fallbackItems) {
      const row = fallbackRows.get(fallback.id);
      fallback.name.zh = required(
        translations.localized(row && translations.tableText(row.rowOffset, 1), locale),
        `vignettes.fallbackItems/${fallback.id}/name`,
      );
    }
    for (const group of result.hairDyeing.colorGroups) {
      if (group.name)
        group.name = field("hairDyeing.colorGroups", group.id, "name", group.name) ?? group.name;
    }
    for (const template of result.vignettes.templates) {
      const collection = "vignettes.templates";
      const row = translations
        .sources(collection, template.id, "name")
        .find((source) => source.table === vignetteTables.display);
      const fields = vignetteFields.display;
      const label = (field: number) =>
        translations.localized(row && translations.tableText(row.rowOffset, field), locale);
      const display = required(label(fields.name), `${collection}/${template.id}/name`);
      template.name.zh = display;
      const joined = required(label(fields.labels), `${collection}/${template.id}/requirements`);
      const separator = locale === "ja" && template.id === 1001 ? "、" : ";";
      const requirementLabels = joined.split(separator).map((text) => text.trim());
      if (
        requirementLabels.length !== template.requirements.length ||
        requirementLabels.some((part) => !part)
      )
        throw new Error(`小栖地条件译文与条件数量不符：${locale}/${template.id}`);
      for (const rule of template.placementRules) {
        if (!rule.text) continue;
        const row = vignetteRuleRows.get(rule.ruleId);
        const value = translations.localized(
          row && translations.tableText(row.rowOffset, 1),
          locale,
        );
        if (value) rule.text.zh = value;
      }
      for (const [index, requirement] of template.requirements.entries())
        requirement.label.zh = requirementLabels[index]!;
    }
    return { dataset: result, furnitureTypeLabels };
  };
}

export function readProjector(directory: string, dataset: Dataset) {
  const source = path.join(directory, "source");
  const tables = new Tables(path.join(source, "prepared"));
  const { sources } = loadClientGameplayTags(source, tables);
  const { fields } = readJson<FieldEvidenceReport>(path.join(directory, FIELD_EVIDENCE_FILE));
  return createDatasetProjection(dataset, tables, fields, sources);
}
