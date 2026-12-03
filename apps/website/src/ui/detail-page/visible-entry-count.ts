export function visibleEntryCount(
  widths: readonly number[],
  availableWidth: number,
  gap: number,
  triggerWidth: number,
) {
  let usedWidth = 0;
  let countWithTrigger = 0;
  for (const [index, width] of widths.entries()) {
    usedWidth += (index > 0 ? gap : 0) + width;
    if (usedWidth > availableWidth) return countWithTrigger;
    if (usedWidth + gap + triggerWidth <= availableWidth) countWithTrigger = index + 1;
  }
  return widths.length;
}
