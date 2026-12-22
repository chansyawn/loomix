export function tableScrollTarget(
  widths: readonly number[],
  viewportWidth: number,
  scrollLeft: number,
  direction: 1 | -1,
  endInset = 0,
) {
  const [fixed = 0, ...columns] = widths;
  const available = Math.max(0, viewportWidth - fixed);
  const page = Math.max(0, available - endInset);
  let offset = 0;
  let target = scrollLeft;
  for (const width of columns) {
    const distance = (offset - scrollLeft) * direction;
    if (distance > 1 && distance <= page + 1 && (offset - target) * direction > 0) {
      target = offset;
    }
    offset += width;
  }
  const edge = direction === 1 ? Math.max(0, offset - available) : 0;
  if (Math.abs(edge - scrollLeft) <= page + 1) return edge;
  return target === scrollLeft ? scrollLeft + direction * page * 0.9 : target;
}
