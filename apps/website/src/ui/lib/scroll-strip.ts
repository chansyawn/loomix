interface ItemBounds {
  start: number;
  end: number;
}

interface StripBounds {
  width: number;
  limit: number;
  offset: number;
  inset: number;
}

export function stripScrollTarget(
  items: readonly ItemBounds[],
  { width, limit, offset, inset }: StripBounds,
  direction: 1 | -1,
) {
  const forward = direction === 1;
  const edge = forward ? limit : 0;
  const boundary = forward ? offset + width - inset : offset + inset;
  const next = forward
    ? items.find((item) => item.end > boundary + 1)
    : [...items].reverse().find((item) => item.start < boundary - 1);
  if (!next) return edge;
  const target = forward ? next.start - inset : next.end - width + inset;
  const page = Math.max(1, width - 2 * inset);
  const position = (target - offset) * direction > 1 ? target : offset + direction * page * 0.9;
  return Math.max(0, Math.min(limit, position));
}

export function stripRevealTarget(
  { start, end }: ItemBounds,
  { width, limit, offset, inset }: StripBounds,
) {
  if (end - start > width - 2 * inset) {
    if (start <= inset) return 0;
    if (end >= limit + width - inset) return limit;
    return start - inset;
  }
  if (start < offset + inset && offset > 1) return Math.max(0, start - inset);
  if (end > offset + width - inset && limit - offset > 1) {
    return Math.min(limit, end - width + inset);
  }
  return offset;
}
