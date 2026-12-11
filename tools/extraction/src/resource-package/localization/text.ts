import { profile } from "../../profile.ts";
import type { FieldEvidence, TableFieldSource } from "../../extraction/evidence/domain-schema.ts";
import { plainText } from "../../extraction/source/catalog/model.ts";
import type { Tables } from "../../extraction/source/decode/tables.ts";
import type { TextEntry } from "../../extraction/types.ts";

export const translationColumns = { "zh-Hant": 2, en: 0, ja: 8 } as const;
export type TranslationLocale = keyof typeof translationColumns;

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

  function find(collection: string, id: number | string, field: string, original: string) {
    const evidence = sources(collection, id, field);
    const matching = (possibilities: (TextEntry | undefined)[]) => {
      const unique = new Set(
        possibilities.filter(
          (entry): entry is TextEntry =>
            entry !== undefined && plainText(entry.nameZh) === plainText(original),
        ),
      );
      return unique.size === 1 ? unique.values().next().value : undefined;
    };
    const direct = matching(
      evidence
        .filter((source) => source.table === profile.roots.textmap)
        .map((source) => rowText.get(source.rowOffset)),
    );
    if (direct) return direct;
    return matching(
      evidence
        .filter((source) => source.table !== profile.roots.textmap && source.fields.length <= 3)
        .flatMap((source) => source.fields.map((index) => tableText(source.rowOffset, index))),
    );
  }

  return { sources, localized, tableText, find };
}
