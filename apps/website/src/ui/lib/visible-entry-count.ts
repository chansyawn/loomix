export function visibleEntryCount(
  widths: readonly number[],
  availableWidth: number,
  gap: number,
  triggerWidth: number,
  lines: 1 | 2,
) {
  let line = 1;
  let usedWidth = 0;
  let countWithTrigger = 0;
  for (const [index, width] of widths.entries()) {
    if (usedWidth && usedWidth + gap + width > availableWidth) {
      line++;
      usedWidth = 0;
    }
    if (line > lines || width > availableWidth) return countWithTrigger;
    usedWidth += (usedWidth ? gap : 0) + width;
    if (line < lines || usedWidth + gap + triggerWidth <= availableWidth) {
      countWithTrigger = index + 1;
    }
  }
  return widths.length;
}
