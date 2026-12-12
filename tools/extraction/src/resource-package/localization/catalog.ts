import type { Dataset } from "@loomix/schema/dataset";
import type { Tables } from "../../extraction/source/decode/tables.ts";
import { hashTextKey } from "../../extraction/source/decode/tables.ts";
import type { CreatureDisplayMap } from "../../extraction/source/decode/bindata.ts";
import type { ClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import { profile } from "../../profile.ts";
import type { ClientTranslation, TranslationLocale } from "./text.ts";

const giftarium = {
  "zh-Hant": "萬禮館",
  en: "Giftarium",
  ja: "万礼館",
  fr: "Cadeaurium",
  de: "Geschenkepavillion",
  es: "regalario",
  pt: "Presentário",
  ru: "Регалиум",
  ko: "만물 기념품관",
  th: "โถงของขวัญ",
  vi: "Khu Triển Lãm Quà Tặng",
  id: "Giftarium",
  tr: "Hediye Müzesi",
  it: "Regalario",
};
const germanFertilizerHeadings = new Map([
  [20080, "Spezialdünger"],
  [20082, "Schnellwuchs-Dünger"],
]);
const cookware = new Map([
  [2000021, 4283280979],
  [2000022, 4283280980],
  [2000023, 4283280981],
]);
const dishCategories = new Map([
  ["炒菜", 1030065912],
  ["炖菜", 1030065913],
  ["烧烤", 1030065914],
  ["汤羹", 1030065915],
  ["甜点", 1030065916],
  ["饮品", 1030065917],
  ["炸物", 1030065918],
  ["主食", 1030065919],
]);

export function catalogTranslation(
  tables: Tables,
  translations: ClientTranslation,
  client: ClientGameplayTags,
  display: CreatureDisplayMap,
) {
  const difficulties = tables.byId(profile.roots.recipeDifficulty);
  const effects = tables.byId(profile.roots.buffs);
  const habitats = new Map(
    client.tags
      .filter((tag) => tag.enumName?.startsWith("Habitat_"))
      .map((tag) => [`CHabitat_${tag.enumName}`, client.names.get(tag.id)?.textId]),
  );
  return (result: Dataset, locale: TranslationLocale) => {
    const required = (text: string | null | undefined, address: string) => {
      if (!text?.trim()) throw new Error(`缺少 ${locale} 资料译文：${address}`);
      return text.trim();
    };
    const byHash = (hash: number | undefined, original: string, address: string) => {
      const entry = hash && tables.textmap[hash];
      if (!entry || plainText(entry.nameZh) !== original)
        throw new Error(`客户端词条不符：${locale}/${address} (${hash}, ${original})`);
      return required(plainText(translations.localized(entry, locale)), `${address}/${hash}`);
    };
    const byRow = (row: { rowOffset: number } | undefined, field: number, address: string) =>
      required(
        plainText(
          translations.localized(row && translations.tableText(row.rowOffset, field), locale),
        ),
        `${address}/${field}`,
      );
    for (const item of result.catalog.items) {
      const address = `catalog.items/${item.id}`;
      if ((item.kind === "clothing" || item.kind === "plant") && item.omnidexTab) {
        item.omnidexTab.label = required(
          translations.translate(
            "catalog.items",
            item.id,
            "omnidexTab",
            item.omnidexTab.label,
            locale,
          ),
          `${address}/omnidexTab`,
        );
      }
      if (item.kind === "creature") {
        for (const field of [
          "region",
          "habitat",
          "activeSeasons",
          "activeTimes",
          "activeWeather",
        ] as const)
          for (const option of item[field] ?? []) {
            const key =
              display[option.value]?.textContent?.textId ??
              habitats.get(option.value) ??
              option.value;
            option.label = byHash(hashTextKey(key), option.label, `${address}/${field}/${key}`);
          }
      }
      if (item.kind !== "dish") continue;
      for (const effect of item.effects ?? []) {
        const row = effects.get(effect.effectId);
        const key = `${address}/effects/${effect.effectId}`;
        if (effect.name) effect.name = byRow(row, 1, key);
        if (effect.description) effect.description = byRow(row, 19, key);
      }
      const recipe = item.cookingRecipe;
      if (!recipe) continue;
      if (recipe.difficulty)
        recipe.difficulty = byRow(
          difficulties.get(recipe.difficultyId),
          1,
          `${address}/difficulty`,
        );
      if (recipe.cookware)
        recipe.cookware = byHash(
          cookware.get(recipe.cookwareId!),
          recipe.cookware,
          `${address}/cookware`,
        );
      const chance = recipe.chanceSource;
      if (chance)
        chance.dishCategory = byHash(
          dishCategories.get(chance.dishCategory),
          chance.dishCategory,
          `${address}/chanceSource`,
        );
    }
    for (const shop of result.catalog.shops) {
      const address = `catalog.shops/${shop.id}`;
      if (shop.id === "giftarium") {
        const text = translations.localized(tables.textmap[1415967509], locale);
        if (!text?.includes(giftarium[locale]))
          throw new Error(`专名不符：${locale}/${address}/1415967509`);
        shop.name = giftarium[locale];
      } else
        shop.name = required(
          translations.translate("catalog.shops", shop.id, "name", shop.name, locale),
          `${address}/name`,
        );
      for (const tab of shop.tabs ?? [])
        tab.name = required(
          translations.translate("catalog.shops", shop.id, "tabs", tab.name, locale),
          `${address}/tabs/${tab.id}`,
        );
      if (shop.paymentNote) {
        const text = translations.localized(tables.textmap[88034602], locale);
        shop.paymentNote = required(
          locale === "th"
            ? text?.match(/\n2\.\s*([^\n]+?) ทั้งนี้/u)?.[1]
            : text?.match(/(?:^|\n)2\.\s*([^\n]+?[。.])(?:\s|$|[^0-9])/u)?.[1],
          `${address}/paymentNote/88034602`,
        );
      }
    }
    const names = new Map(result.catalog.items.map((item) => [item.id, item.name]));
    for (const product of result.fertilizerBlend.products) {
      const entry = translations
        .sources("fertilizerBlend.products", product.itemId, "$")
        .find((source) => source.table === profile.roots.textmap);
      const text = translations.localized(
        entry && translations.rowText.get(entry.rowOffset),
        locale,
      );
      const lines = [
        ...(text ?? "").matchAll(/<color=[^>]+>([^<]+)<\/color>\s*[:：]\s*([^<\n]+)/gu),
      ];
      const heading = locale === "de" ? germanFertilizerHeadings.get(product.itemId) : undefined;
      product.description = required(
        lines.find(([, name]) => name === (heading ?? names.get(product.itemId)))?.[2],
        `fertilizerBlend.products/${product.itemId}/description`,
      );
    }
  };
}
