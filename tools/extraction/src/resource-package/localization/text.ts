import assert from "node:assert/strict";
import type { AcquisitionHint } from "@loomix/schema/catalog";
import { profile } from "../../profile.ts";
import type { FieldProvenance, TableFieldSource } from "../../extraction/evidence/domain-schema.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import type { Tables } from "../../extraction/source/decode/tables.ts";
import {
  textMapTranslator,
  type TranslationLocale,
} from "../../extraction/source/decode/textmap.ts";
import type { TextEntry } from "../../extraction/types.ts";

export type { TranslationLocale };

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

export function acquisitionHintTranslation(
  tables: Tables,
  localized: ClientTranslation["localized"],
) {
  const definitions = tables.byId(profile.roots.acquisitionHints);
  return (hints: AcquisitionHint[] | null, locale: TranslationLocale, address: string) =>
    hints?.map(({ sourceId, label }) => {
      const row = definitions.get(sourceId);
      const path = `${locale}/${address}/acquisitionHints/${sourceId}`;
      if (!row) throw new Error(`未知获取提示：${path}`);
      const key = tables.uint(row, 1);
      const entry = key === null ? undefined : tables.textmap[key];
      if (plainText(entry?.nameZh) !== plainText(label))
        throw new Error(`获取提示原文不符：${path}`);
      const text = plainText(localized(entry, locale));
      if (label && !text) throw new Error(`缺少获取提示译文：${path}`);
      return { sourceId, label: text };
    }) ?? null;
}

export function clientTranslation(tables: Tables, proofs: readonly FieldProvenance[]) {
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

  const localized = textMapTranslator(reader);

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

  return { sources, localized, tableText, translate, inlineCreatureDescriptions };
}

export type ClientTranslation = ReturnType<typeof clientTranslation>;
