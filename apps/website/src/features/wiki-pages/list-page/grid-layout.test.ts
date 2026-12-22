import { describe, expect, it } from "vite-plus/test";
import { compactGrid, gridGeometry, gridRow, itemGrid, wideGrid } from "./grid-layout";

describe("collection grid geometry", () => {
  it.each([2, 3, 4, 5, 6, 7, 8])("fits %i item columns at their minimum width", (columns) => {
    const size = { heightRem: 10.75 };
    const cardWidth = columns === 2 ? 120 : 136;
    const width = columns * cardWidth + (columns - 1) * 16;
    expect(gridGeometry(width - 1, itemGrid, size, 16).columns).toBe(columns - 1);
    expect(gridGeometry(width, itemGrid, size, 16)).toEqual({
      columns,
      cardWidth,
      gap: 16,
      rowHeight: 172,
    });
  });

  it.each([
    [100, 1],
    [255, 1],
    [256, 2],
    [262, 2],
    [288, 2],
    [487, 2],
    [488, 3],
    [655, 3],
    [656, 4],
    [823, 4],
    [824, 5],
    [991, 5],
    [992, 6],
    [1159, 6],
    [1160, 7],
    [1800, 7],
  ])("fits standard cards at width %i without exceeding seven columns", (width, columns) => {
    const result = gridGeometry(
      width,
      compactGrid,
      { aspectRatio: 4 / 3, captionHeightRem: 3.25 },
      16,
    );
    expect(result.columns).toBe(columns);
    expect(result.cardWidth * columns + (columns - 1) * 16).toBeCloseTo(width);
    expect(result.cardWidth).toBeGreaterThanOrEqual(Math.min(width, columns === 2 ? 120 : 152));
    expect(result.rowHeight).toBeCloseTo(result.cardWidth * 0.75 + 52);
  });

  it.each([
    [100, 1],
    [255, 1],
    [256, 2],
    [262, 2],
    [288, 2],
    [703, 2],
    [704, 3],
    [943, 3],
    [944, 4],
    [1183, 4],
    [1184, 5],
    [2400, 5],
  ])("fits wide cards at width %i without exceeding five columns", (width, columns) => {
    const result = gridGeometry(
      width,
      wideGrid,
      { aspectRatio: 7 / 4, captionHeightRem: 2.25 },
      16,
    );
    expect(result.columns).toBe(columns);
    expect(result.cardWidth * columns + (columns - 1) * 16).toBeCloseTo(width);
    expect(result.cardWidth).toBeGreaterThanOrEqual(Math.min(width, columns === 2 ? 120 : 224));
    expect(result.rowHeight).toBeCloseTo((result.cardWidth * 4) / 7 + 36);
  });

  it("scales the caption height and gap with the root font size", () => {
    const result = gridGeometry(
      320,
      compactGrid,
      { aspectRatio: 4 / 3, captionHeightRem: 3.25 },
      20,
    );
    expect(result.gap).toBe(20);
    expect(result.cardWidth).toBe(150);
    expect(result.rowHeight).toBeCloseTo(150 * 0.75 + 65);
  });

  it("keeps item rows aligned from two columns to the eight-column limit", () => {
    const size = { heightRem: 10.75 };
    expect(gridGeometry(320, itemGrid, size, 16).rowHeight).toBe(172);
    expect(gridGeometry(1232, itemGrid, size, 16)).toEqual({
      columns: 8,
      cardWidth: 140,
      gap: 16,
      rowHeight: 172,
    });
    expect(gridGeometry(1800, itemGrid, size, 16).columns).toBe(8);
    expect(gridGeometry(992, itemGrid, size, 20).rowHeight).toBe(215);
  });

  it("groups partial final rows without losing records", () => {
    const rows = [1, 2, 3, 4, 5];
    expect(gridRow(rows, 0, 2)).toEqual([1, 2]);
    expect(gridRow(rows, 2, 2)).toEqual([5]);
    expect(gridRow(rows, 3, 2)).toEqual([]);
    expect(rows).toEqual([1, 2, 3, 4, 5]);
  });
});
