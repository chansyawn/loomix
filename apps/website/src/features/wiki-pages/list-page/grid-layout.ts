export interface GridLayout {
  breakpoints: readonly number[];
  className: string;
}

export type CardSize = { aspectRatio: number; captionHeightRem: number } | { heightRem: number };

const grid =
  "grid grid-cols-[repeat(var(--card-columns),minmax(0,1fr))] content-start gap-4 [--card-columns:1]";

export const itemGrid: GridLayout = {
  breakpoints: [256, 440, 592, 744, 896, 1048, 1200],
  className: `${grid} @min-[256px]:[--card-columns:2] @min-[440px]:[--card-columns:3] @min-[592px]:[--card-columns:4] @min-[744px]:[--card-columns:5] @min-[896px]:[--card-columns:6] @min-[1048px]:[--card-columns:7] @min-[1200px]:[--card-columns:8]`,
};

export const compactGrid: GridLayout = {
  breakpoints: [256, 488, 656, 824, 992, 1160],
  className: `${grid} @min-[256px]:[--card-columns:2] @min-[488px]:[--card-columns:3] @min-[656px]:[--card-columns:4] @min-[824px]:[--card-columns:5] @min-[992px]:[--card-columns:6] @min-[1160px]:[--card-columns:7]`,
};

export const wideGrid: GridLayout = {
  breakpoints: [256, 656, 880, 1104],
  className: `${grid} @min-[256px]:[--card-columns:2] @min-[656px]:[--card-columns:3] @min-[880px]:[--card-columns:4] @min-[1104px]:[--card-columns:5]`,
};

export const wideCardSize = { aspectRatio: 2, captionHeightRem: 3 };

export function initialGridHeight(count: number, cardSize: CardSize) {
  const rows = `round(up, ${count} / var(--card-columns), 1)`;
  const width = "((100cqw + 1rem) / var(--card-columns) - 1rem)";
  const height =
    "heightRem" in cardSize
      ? `${cardSize.heightRem}rem`
      : `${width} / ${cardSize.aspectRatio} + ${cardSize.captionHeightRem}rem`;
  return `calc(${rows} * (${height} + 1rem) - 1rem)`;
}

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
