import assert from "node:assert/strict";
import { profile } from "../../profile.ts";
import type { FieldEvidence, TableFieldSource } from "../../extraction/evidence/domain-schema.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import type { Tables } from "../../extraction/source/decode/tables.ts";
import type { TextEntry } from "../../extraction/types.ts";

export const translationColumns = {
  "zh-Hant": 2,
  en: 0,
  ja: 8,
  fr: 3,
  de: 4,
  es: 5,
  pt: 6,
  ru: 7,
  ko: 9,
  th: 10,
  vi: 11,
  id: 12,
  tr: 13,
  it: 14,
} as const;
export type TranslationLocale = keyof typeof translationColumns;

export function uniqueTranslation(
  values: (string | null)[],
  address: string,
  format: "plain" | "raw" = "plain",
) {
  const unique = new Set(
    (format === "plain" ? values.map(plainText) : values).filter((text) => text !== null),
  );
  if (unique.size > 1) throw new Error(`译文冲突：${address} (${[...unique].join(" / ")})`);
  return unique.values().next().value ?? null;
}

export function clientTranslation(tables: Tables, proofs: readonly FieldEvidence[]) {
  const rowText = new Map(Object.values(tables.textmap).map((entry) => [entry.rowOffset, entry]));
  const byField = new Map(
    proofs.map((proof) => [
      `${proof.entity.collection}/${proof.entity.id}/${proof.fieldPath}`,
      proof,
    ]),
  );
  const { reader } = tables;

  function sources(collection: string, id: number | string, field: string) {
    return (byField.get(`${collection}/${id}/${field}`)?.sources ?? []).filter(
      (source): source is TableFieldSource =>
        source.kind === "table" && source.file.endsWith("/ed.obb"),
    );
  }

  function tableText(rowOffset: number, field: number) {
    const position = reader.requiredFields(rowOffset)[field];
    return position == null ? undefined : tables.textmap[reader.u32(position)];
  }

  function localized(entry: TextEntry | undefined, locale: TranslationLocale) {
    const position = entry && reader.requiredFields(entry.rowOffset)[translationColumns[locale]];
    return position == null ? null : reader.string(position)?.text.trim() || null;
  }

  function matchingEntries(
    collection: string,
    id: number | string,
    field: string,
    original: string,
  ) {
    const evidence = sources(collection, id, field);
    const matching = (possibilities: (TextEntry | undefined)[]) =>
      possibilities.filter(
        (entry): entry is TextEntry =>
          entry !== undefined && plainText(entry.nameZh) === plainText(original),
      );
    const direct = matching(
      evidence
        .filter((source) => source.table === profile.roots.textmap)
        .map((source) => rowText.get(source.rowOffset)),
    );
    return direct.length
      ? direct
      : matching(
          evidence
            .filter((source) => source.table !== profile.roots.textmap && source.fields.length <= 3)
            .flatMap((source) => source.fields.map((index) => tableText(source.rowOffset, index))),
        );
  }

  function translate(
    collection: string,
    id: number | string,
    field: string,
    original: string,
    locale: TranslationLocale,
    format: "plain" | "raw" = "plain",
  ) {
    const entries = matchingEntries(collection, id, field, original);
    return uniqueTranslation(
      entries.map((entry) => localized(entry, locale)),
      `${locale}/${collection}/${id}/${field}`,
      format,
    );
  }

  function inlineCreatureDescriptions(
    items: readonly { id: number; description: string | null }[],
    expected: ReadonlySet<number>,
  ) {
    const creatures = tables.byId(profile.roots.creatures);
    const inline = new Set<number>();
    for (const { id, description } of items) {
      if (!description || matchingEntries("catalog.items", id, "description", description).length)
        continue;
      const raw = tables.string(creatures.get(id), profile.fields.creatures.description);
      assert.equal(plainText(raw), description, `生物描述缺少可核对的内联原文：${id}`);
      inline.add(id);
    }
    assert.deepEqual(inline, expected, "请复核无独立译文的生物内联描述");
    return inline;
  }

  return { sources, localized, tableText, translate, inlineCreatureDescriptions, rowText };
}

export type ClientTranslation = ReturnType<typeof clientTranslation>;
