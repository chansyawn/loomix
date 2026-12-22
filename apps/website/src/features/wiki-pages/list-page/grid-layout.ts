export interface GridLayout {
  breakpoints: readonly number[];
  className: string;
  virtualRowClassName?: string;
}

export type CardSize = { aspectRatio: number; captionHeightRem: number } | { heightRem: number };

export const compactGrid: GridLayout = {
  breakpoints: [256, 488, 656, 824, 992, 1160],
  className:
    "grid grid-cols-1 gap-4 @min-[256px]:grid-cols-2 @min-[488px]:grid-cols-3 @min-[656px]:grid-cols-4 @min-[824px]:grid-cols-5 @min-[992px]:grid-cols-6 @min-[1160px]:grid-cols-7",
};

export const wideGrid: GridLayout = {
  breakpoints: [256, 704, 944, 1184],
  className:
    "grid grid-cols-1 gap-4 @min-[256px]:grid-cols-2 @min-[704px]:grid-cols-3 @min-[944px]:grid-cols-4 @min-[1184px]:grid-cols-5",
};

export function gridGeometry(
  width: number,
  layout: GridLayout,
  cardSize: CardSize,
  remSize: number,
) {
  const columns = 1 + layout.breakpoints.filter((breakpoint) => width >= breakpoint).length;
  const gap = remSize;
  const cardWidth = (width - (columns - 1) * gap) / columns;
  const rowHeight =
    "heightRem" in cardSize
      ? cardSize.heightRem * remSize
      : cardWidth / cardSize.aspectRatio + cardSize.captionHeightRem * remSize;
  return {
    columns,
    gap,
    cardWidth,
    rowHeight,
  };
}

export function gridRow<T>(rows: readonly T[], index: number, columns: number): T[] {
  return rows.slice(index * columns, (index + 1) * columns);
}
