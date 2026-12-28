import path from "node:path";
import {
  parseCreatureDisplay,
  type CreatureDisplayMap,
} from "../../extraction/source/decode/bindata.ts";
import type { BinDataAsset } from "../../extraction/types.ts";
import { guideTranslation } from "./life-guide.ts";
import { introductionBody } from "../../extraction/source/life-guide/introductions.ts";
import { guideLabel } from "../../extraction/source/life-guide/text.ts";
import { catalogTranslation } from "./catalog.ts";
import { FIELD_PROVENANCE_FILE } from "../../extraction/files.ts";
import {
  globalAnnouncements,
  readSeasonCalendar,
  type SeasonCalendarSource,
} from "../../extraction/external/season-calendar.ts";
import { groupBy } from "../../workflow/group-by.ts";
import { readJson } from "../../workflow/json.ts";
import { loadClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import type { FieldProvenanceReport } from "../../extraction/evidence/domain-schema.ts";
import type { Dataset } from "@loomix/schema/dataset";
import { projectTagNames } from "./tags.ts";
import { tagLabels } from "./tag-labels.ts";
import type { ClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import { profile } from "../../profile.ts";
import type { FieldProvenance } from "../../extraction/evidence/domain-schema.ts";
import { Tables, hashTextKey } from "../../extraction/source/decode/tables.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import { clientTranslation, type TranslationLocale } from "./text.ts";
import { vignetteFields, vignetteTables } from "../../extraction/source/vignettes/profile.ts";

const expectedInlineDescriptions = new Set([
  41024, 41049, 41051, 41278, 41279, 43056, 43058, 44085, 44086,
]);

export function createDatasetProjection(
  dataset: Dataset,
  tables: Tables,
  evidence: readonly FieldProvenance[],
  client: ClientGameplayTags,
  display: CreatureDisplayMap,
  calendar: SeasonCalendarSource,
) {
  const translations = clientTranslation(tables, evidence);
  const inlineDescriptions = translations.inlineCreatureDescriptions(
    dataset.catalog.items.filter((item) => item.kind === "creature"),
    expectedInlineDescriptions,
  );
  const tags = projectTagNames(
    client,
    (textId, locale) => translations.localized(tables.textmap[hashTextKey(textId)], locale),
    tagLabels,
  );
  const projectGuide = guideTranslation(tables, translations.localized);
  const projectCatalog = catalogTranslation(tables, translations, client, display);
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

  function project(locale: TranslationLocale) {
    const result = structuredClone(dataset);
    result.context.locale = locale;
    projectGuide(result.lifeGuide, locale);
    result.gameplayTags = tags.byLocale.get(locale)!;
    const missingDescriptions: number[] = [];
    function required(value: string | null | undefined, address: string): string {
      if (!value) throw new Error(`缺少 ${locale} 资料译文：${address}`);
      return value;
    }
    function field(collection: string, id: number | string, name: string, original: string) {
      return translations.translate(collection, id, name, original, locale);
    }
    for (const dialog of result.introductions) {
      const title = (path: string, original: string) =>
        guideLabel(
          required(
            field("introductions", dialog.id, path, original),
            `introductions/${dialog.id}/${path}`,
          ),
        );
      dialog.title = title("title", dialog.title);
      dialog.sections = dialog.sections.map((section, index) => {
        const { id } = section;
        const raw = required(
          translations.localized(tables.textmap[id], locale),
          `introductions/${dialog.id}/${id}`,
        );
        return {
          id,
          title: title(`sections.${index}.title`, section.title),
          ...introductionBody(raw, id, locale),
        };
      });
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
        hints.map((original) =>
          required(
            field(collection, id, "acquisitionHints", original),
            `${collection}/${id}/acquisitionHints/${original}`,
          ),
        ),
      );
      return values.size ? [...values] : null;
    }
    for (const item of result.catalog.items) {
      name("catalog.items", item);
      if (item.kind === "lucaFruit") {
        for (const key of ["positionName", "sourceHint"] as const)
          item[key] = required(
            field("catalog.items", item.id, key, item[key]),
            `catalog.items/${item.id}/${key}`,
          );
      }
      if ("acquisitionHints" in item)
        item.acquisitionHints = localizedHints("catalog.items", item.id, item.acquisitionHints);
      if (item.kind === "neighborOutfit" && item.description) {
        const source = translations
          .sources("catalog.items", item.id, "description")
          .find((value) => value.table === profile.roots.ui && value.fields.includes(27));
        item.description = required(
          plainText(
            translations.localized(source && translations.tableText(source.rowOffset, 27), locale),
          ),
          `catalog.items/${item.id}/description/27`,
        );
      } else if (item.description) {
        description("catalog.items", item);
        if (!item.description) {
          if (item.kind !== "creature" || !inlineDescriptions.has(item.id))
            throw new Error(`缺少 ${locale} 资料译文：catalog.items/${item.id}/description`);
          missingDescriptions.push(item.id);
        }
      }
    }
    for (const display of result.catalog.rewardDisplays) {
      name("catalog.rewardDisplays", display);
      if (display.description)
        display.description = required(
          field("catalog.rewardDisplays", display.id, "description", display.description),
          `catalog.rewardDisplays/${display.id}/description`,
        );
    }
    for (const season of result.themeSeasons) {
      const source = calendar.seasons.find((entry) => entry.id === season.id);
      if (season.calendar && source?.global)
        season.calendar.global = globalAnnouncements(source.global, locale);
      const localize = (path: string, original: string) =>
        required(
          field("themeSeasons", season.id, path, original),
          `themeSeasons/${season.id}/${path}`,
        );
      for (const key of ["name", "subtitle", "passDescription"] as const)
        season[key] = localize(key, season[key]);
      for (const key of ["entryQuest", "storyQuest"] as const)
        if (season[key]) season[key] = localize(key, season[key]);
      season.volumes.forEach((volume, i) => {
        for (const key of ["name", "summary"] as const) {
          volume[key] = localize(`volumes.${i}.${key}`, volume[key]);
          volume.chapters.forEach((chapter, j) => {
            chapter[key] = localize(`volumes.${i}.chapters.${j}.${key}`, chapter[key]);
          });
        }
      });
    }
    projectCatalog(result, locale);
    for (const key of ["roads", "decalGroups", "decals"] as const)
      for (const entry of result.construction[key]) name(`construction.${key}`, entry);
    const slots = tables.byId(profile.roots.neighborOutfitSlots);
    for (const item of result.catalog.items) {
      if (item.kind === "neighborOutfit") {
        const row = slots.get(item.slotId);
        if (item.slotName)
          item.slotName = required(
            translations.localized(row && translations.tableText(row.rowOffset, 4), locale),
            `catalog.items/${item.id}/slotName`,
          );
      }
      if (item.kind !== "furniture" || !item.furnitureType) continue;
      const source = translations
        .sources("catalog.items", item.id, "furnitureType")
        .find((source) => source.table === profile.roots.furnitureTypes);
      const category = translations.localized(
        source && translations.tableText(source.rowOffset, 2),
        locale,
      );
      const subcategory = translations.localized(
        source && translations.tableText(source.rowOffset, 4),
        locale,
      );
      if (item.furnitureType.label)
        item.furnitureType.label = required(
          category && subcategory ? [category, subcategory].join(" · ") : null,
          `catalog.items/${item.id}/furnitureType`,
        );
    }
    for (const collection of result.catalog.collections) {
      name("catalog.collections", collection);
      if (collection.acquisitionHints !== undefined)
        collection.acquisitionHints = localizedHints(
          "catalog.collections",
          collection.id,
          collection.acquisitionHints,
        );
      if (collection.description)
        collection.description = required(
          field("catalog.collections", collection.id, "description", collection.description),
          `catalog.collections/${collection.id}/description`,
        );
    }
    for (const unlock of result.neighbors.commonUnlocks) {
      for (const key of ["name", "description"] as const) {
        const original = unlock[key];
        if (original)
          unlock[key] = required(
            field("neighbors.commonUnlocks", unlock.unlockLevel, key, original),
            `neighbors.commonUnlocks/${unlock.unlockLevel}/${key}`,
          );
      }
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
        original &&
        required(
          field(collection, neighbor.id, key, original),
          `${collection}/${neighbor.id}/${key}`,
        );
      neighbor.profile.nickname = localized("profile.nickname", neighbor.profile.nickname);
      for (const star of neighbor.stars) {
        const row = npcStarRows
          .get(neighbor.id)
          ?.find(
            (candidate) =>
              tables.uint(candidate, 0) === star.galaxyIndex &&
              tables.text(candidate, 6) === star.name,
          );
        if (!row) throw new Error(`星系身份不符：${locale}/neighbors/${neighbor.id}/${star.name}`);
        star.name = required(
          translations.localized(translations.tableText(row.rowOffset, 6), locale),
          `neighbors/${neighbor.id}/star`,
        );
        if (star.galaxy)
          star.galaxy = required(
            translations.localized(translations.tableText(row.rowOffset, 1), locale),
            `neighbors/${neighbor.id}/galaxy/${star.galaxyIndex}`,
          );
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
        if (ability.additionalRequirement) {
          const key = `abilities.${index}.additionalRequirement`;
          ability.additionalRequirement.description = required(
            localized(key, ability.additionalRequirement.description),
            `neighbors/${neighbor.id}/${key}`,
          );
        }
        ability.name = localized(`abilities.${index}.name`, ability.name);
        ability.description = localized(`abilities.${index}.description`, ability.description);
      }
      for (const [index, upgrade] of neighbor.upgrades.entries()) {
        if (!upgrade.memoTitle) continue;
        const key = `upgrades.${index}.memoTitle`;
        upgrade.memoTitle = required(
          translations.translate(collection, neighbor.id, key, upgrade.memoTitle, locale, "raw"),
          `${collection}/${neighbor.id}/${key}`,
        );
      }
      for (const [index, stage] of (neighbor.house?.stages ?? []).entries()) {
        stage.name = required(
          localized(`house.stages.${index}.name`, stage.name),
          `${collection}/${neighbor.id}/house.stages.${index}.name`,
        );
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
        ? required(
            translations.localized(tables.textmap[hashTextKey(unlockKey)], locale),
            `starsea.regions/${region.id}/unlockTip/${unlockKey}`,
          )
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
      fallback.name = required(
        translations.localized(row && translations.tableText(row.rowOffset, 1), locale),
        `vignettes.fallbackItems/${fallback.id}/name`,
      );
    }
    for (const group of result.hairDyeing.colorGroups) {
      if (group.name)
        group.name = required(
          field("hairDyeing.colorGroups", group.id, "name", group.name),
          `hairDyeing.colorGroups/${group.id}/name`,
        );
    }
    for (const config of result.hairDyeing.hairstyleConfigs) {
      for (const [index, region] of config.regions.entries()) {
        const key = `regions.${index}.name`;
        if (region.name)
          region.name = required(
            field("hairDyeing.hairstyleConfigs", config.itemId, key, region.name),
            `hairDyeing.hairstyleConfigs/${config.itemId}/${key}`,
          );
      }
    }
    for (const template of result.vignettes.templates) {
      const collection = "vignettes.templates";
      const row = translations
        .sources(collection, template.id, "name")
        .find((source) => source.table === vignetteTables.display);
      template.name = required(
        translations.localized(
          row && translations.tableText(row.rowOffset, vignetteFields.display.name),
          locale,
        ),
        `${collection}/${template.id}/name`,
      );
      for (const rule of template.placementRules) {
        if (!rule.text) continue;
        const row = vignetteRuleRows.get(rule.ruleId);
        const value = translations.localized(
          row && translations.tableText(row.rowOffset, vignetteFields.rule.text),
          locale,
        );
        rule.text = required(
          value,
          `vignettes.templates/${template.id}/placementRules/${rule.ruleId}`,
        );
      }
    }
    return { dataset: result, missingDescriptions };
  }
  return { project, tags };
}

export function readProjector(directory: string, dataset: Dataset) {
  const source = path.join(directory, "source");
  const tables = new Tables(path.join(source, "prepared"));
  const client = loadClientGameplayTags(source, tables);
  const { fields } = readJson<FieldProvenanceReport>(path.join(directory, FIELD_PROVENANCE_FILE));
  const assets = readJson<BinDataAsset[]>(path.join(source, "bindata-manifest.json"));
  const asset = assets.find((entry) => entry.Name === profile.binData.creatureDisplay);
  if (!asset) throw new Error("缺少生物展示配置");
  const display = parseCreatureDisplay(readJson(path.resolve(source, asset.file)));
  return createDatasetProjection(
    dataset,
    tables,
    fields,
    client,
    display,
    readSeasonCalendar(source),
  );
}
