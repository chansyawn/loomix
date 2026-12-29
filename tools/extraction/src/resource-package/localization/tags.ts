import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import { datasetLocales as locales } from "@loomix/schema/common";
import type { ClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import { groupBy } from "../../workflow/group-by.ts";
import type { TagLabel } from "./tag-labels.ts";
import type { TranslationLocale } from "./text.ts";

export function projectTagNames(
  client: Pick<ClientGameplayTags, "tags" | "names">,
  translate: (textId: string, locale: TranslationLocale) => string | null,
  labels: Readonly<Record<string, TagLabel>>,
) {
  const byEnum = groupBy(client.tags, (tag) => tag.enumName);
  const supplements = new Map<number, TagLabel>();
  for (const [key, label] of Object.entries(labels)) {
    const matches = byEnum.get(key);
    if (matches?.length !== 1 || matches[0].internalName !== label.internalName)
      throw new Error(`标签补译的客户端身份不匹配：${key} / ${label.internalName}`);
    if (locales.some((locale) => !label[locale].trim()))
      throw new Error(`标签补译缺少文案：${key}`);
    supplements.set(matches[0].id, label);
  }

  const byLocale = new Map<(typeof locales)[number], GameplayTags>();
  const coverage = locales.map((locale) => {
    const supplemented: number[] = [];
    const missing: number[] = [];
    const tags = client.tags.map(({ id, internalName, parentId, displayName }) => {
      const { source, textId } = client.names.get(id)!;
      if (locale !== "zh-CN") displayName = textId && translate(textId, locale);
      const tag = { id, internalName, parentId };
      if (displayName?.trim()) return { ...tag, displayName };
      if (source === "corrected")
        throw new Error(`修正后的玩法标签缺少译文：${locale}/${id}/${textId}`);
      const translation = supplements.get(id)?.[locale];
      if (translation) {
        supplemented.push(id);
        return { ...tag, displayName: translation, displayNameSupplemented: true as const };
      }
      missing.push(id);
      return { ...tag, displayName: null };
    });
    byLocale.set(locale, { tags });
    return { locale, translated: tags.length - missing.length, supplemented, missing };
  });
  const used = new Set(coverage.flatMap(({ supplemented }) => supplemented));
  const unused = [...supplements.keys()].filter((id) => !used.has(id));
  if (unused.length) throw new Error(`请移除客户端已覆盖全部语言的标签补译：${unused.join(", ")}`);
  const resolutions = client.tags.map(({ id, enumName }) => ({
    id,
    enumName,
    ...client.names.get(id)!,
  }));
  return { byLocale, report: { total: client.tags.length, resolutions, coverage } };
}

export type TagProjection = ReturnType<typeof projectTagNames>;
