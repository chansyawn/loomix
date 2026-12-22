export interface GridLayout {
  breakpoints: readonly number[];
  className: string;
  virtualRowClassName?: string;
}

export type CardSize = { aspectRatio: number; captionHeightRem: number } | { heightRem: number };

export const itemGrid: GridLayout = {
  breakpoints: [256, 440, 592, 744, 896, 1048, 1200],
  className:
    "grid grid-cols-1 gap-4 @min-[256px]:grid-cols-2 @min-[440px]:grid-cols-3 @min-[592px]:grid-cols-4 @min-[744px]:grid-cols-5 @min-[896px]:grid-cols-6 @min-[1048px]:grid-cols-7 @min-[1200px]:grid-cols-8",
  virtualRowClassName: "grid-rows-[auto_auto_1fr] *:row-span-3 *:grid-rows-subgrid",
};

export const compactGrid: GridLayout = {
  breakpoints: [256, 488, 656, 824, 992, 1160],
  className:
    "grid grid-cols-1 gap-4 @min-[256px]:grid-cols-2 @min-[488px]:grid-cols-3 @min-[656px]:grid-cols-4 @min-[824px]:grid-cols-5 @min-[992px]:grid-cols-6 @min-[1160px]:grid-cols-7",
};

export const wideGrid: GridLayout = {
  breakpoints: [256, 656, 880, 1104],
  className:
    "grid grid-cols-1 gap-4 @min-[256px]:grid-cols-2 @min-[656px]:grid-cols-3 @min-[880px]:grid-cols-4 @min-[1104px]:grid-cols-5",
};

export const wideCardSize = { aspectRatio: 2, captionHeightRem: 3 };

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
