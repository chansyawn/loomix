export const maxFirstColumnPercent = 48;

// initialTableScript 通过 toString() 将此函数嵌入首屏脚本，函数体不能依赖模块作用域中的变量。
export function fitTableColumns(preferred: readonly number[], available: number, endInset: number) {
  // 响应式隐藏列以零宽传入，不参与分页和剩余空间分配。
  const widths = preferred.filter((width) => width > 0);
  const page = available - endInset;
  let remaining = widths.reduce((total, width) => total + width, 0);
  if (page <= 0 || remaining <= available || widths.length < 2) return [];

  const fitted: number[] = [];
  while (fitted.length < widths.length) {
    const start = fitted.length;
    const last = remaining <= available + endInset || start === widths.length - 1;
    let space = last ? available : page;
    if (last) {
      for (let index = start - 1; index >= 0 && space - fitted[index] >= remaining; index--) {
        space -= fitted[index];
      }
    }
    let used = 0;
    while (fitted.length < widths.length) {
      const width = widths[fitted.length];
      if (!last && used && used + width > space) break;
      fitted.push(width);
      used += width;
    }
    remaining -= used;
    const extra = (space - used) / (fitted.length - start);
    for (let index = start; index < fitted.length; index++) fitted[index] += extra;
  }
  let index = 0;
  return preferred.map((width) => (width ? fitted[index++] : 0));
}

export function resizedTableOffset(
  previous: readonly number[],
  fitted: readonly number[],
  scrollLeft: number,
  available: number,
  endInset: number,
  atEnd: boolean,
) {
  if (scrollLeft <= 1 || !fitted.length) return 0;
  const limit = fitted.reduce((sum, width) => sum + width, 0) - available;
  if (atEnd) return limit;
  const page = available - endInset;
  let offset = 0;
  for (let index = 0; index < previous.length; index++) {
    if (previous[index] > scrollLeft + 1) break;
    scrollLeft -= previous[index];
    offset += fitted[index];
  }
  return Math.min(limit, Math.floor((offset + 1) / page) * page);
}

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
  if (!page) return scrollLeft;
  const limit = Math.max(0, columns.reduce((sum, width) => sum + width, 0) - available);
  const adjacentPage =
    direction === 1
      ? Math.ceil((scrollLeft + 1) / page) * page
      : Math.floor((scrollLeft - 1) / page) * page;
  let offset = 0;
  let target = scrollLeft;
  for (const width of columns) {
    const distance = (offset - scrollLeft) * direction;
    if (distance > 1 && distance <= page + 1) {
      if (Math.abs(offset - adjacentPage) <= 1) return Math.min(offset, limit);
      if ((offset - target) * direction > 0) target = offset;
    }
    offset += width;
  }
  const edge = direction === 1 ? limit : 0;
  if (Math.abs(edge - scrollLeft) <= page + 1) return edge;
  return target === scrollLeft ? scrollLeft + direction * page * 0.9 : target;
}
