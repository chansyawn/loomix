import type { CreatureItem, CreatureSeries } from "./model";

type PreviewMember = Pick<CreatureItem, "id" | "image" | "classificationTags">;

export function createCreatureSeriesPreview(items: readonly PreviewMember[]) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const coverage = new Map<string, number>();
  for (const item of items) {
    for (const { value } of item.classificationTags) {
      coverage.set(value, (coverage.get(value) ?? 0) + 1);
    }
  }
  return ({ creatureIds }: Pick<CreatureSeries, "creatureIds">) => {
    const members = creatureIds?.map((id) => byId.get(id)) ?? [];
    const shared = members[0]?.classificationTags.filter(({ value }) =>
      members.every((member) => member?.classificationTags.some((tag) => tag.value === value)),
    );
    const category = shared?.sort(
      (left, right) => coverage.get(left.value)! - coverage.get(right.value)!,
    )[0];
    return { images: members.map((member) => member?.image), category: category?.label };
  };
}
