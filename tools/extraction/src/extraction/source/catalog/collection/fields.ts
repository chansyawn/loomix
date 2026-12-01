import type { ContentContext } from "../context.ts";
import { plainText } from "../model.ts";
import type { CollectionEvidenceBuilder } from "./evidence.ts";
import { localizedSources } from "./evidence.ts";
import { profile } from "../../../../profile.ts";

export function readCreatureFields(
  context: ContentContext,
  id: number,
  proofs: CollectionEvidenceBuilder,
) {
  const { tables } = context;
  const row = context.scope.encyclopedia.get(id);
  const scientificName = plainText(tables.text(row, 16));
  proofs.put(
    "item",
    id,
    "attributes.scientificName",
    scientificName,
    localizedSources(tables, row, [16]),
    `${profile.roots.content}.0 对应物品 ID`,
    `从 ${profile.roots.content}.16 的 TextMap 读取学名并去除标记`,
    "scientific_name_not_configured_or_text_missing",
  );
  return { scientificName };
}
