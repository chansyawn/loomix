export function seriesCardImages(
  cover: string | null,
  members: readonly (string | null | undefined)[] = [],
) {
  const images = new Set<string>();
  if (cover) images.add(cover);
  for (const image of members) {
    if (image) images.add(image);
    if (images.size === 3) break;
  }
  return [...images];
}

export function seriesPreview<T extends { id: number; image: string | null }>(
  memberIds: readonly number[] | null,
  items: readonly T[],
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return (memberIds ?? [])
    .flatMap((id) => {
      const item = byId.get(id);
      return item?.image ? [item] : [];
    })
    .slice(0, 6);
}
