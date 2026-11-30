import { desktopApps, widgets } from "./desktop-items";

type WidgetSlot = {
  [Id in keyof typeof widgets]: {
    id: Id;
    family: (typeof widgets)[Id]["families"][number];
    columns: number;
    rows: number;
  };
}[keyof typeof widgets];

type AppRoute = (typeof desktopApps)[number]["to"];
type Slot = WidgetSlot | AppRoute;

interface DesktopLayout {
  visibility: string;
  columns: number;
  rowHeight: string;
  artSize: string;
  slots: readonly Slot[];
}

export const desktopLayouts = [
  {
    visibility: "block",
    columns: 3,
    rowHeight: "5.125rem",
    artSize: "3.5rem",
    slots: [
      "/catalog",
      "/neighbors",
      "/starsea",
      "/vignettes",
      "/hair-dyeing",
      "/flowers",
      "/furniture",
      "/plants",
      "/creatures",
      "/miscellaneous",
      "/clothing",
      "/dishes",
      { id: "recentActivity", family: "list", columns: 3, rows: 3 },
    ],
  },
  {
    visibility: "hidden @xs/home:block",
    columns: 4,
    rowHeight: "5.375rem",
    artSize: "3.5rem",
    slots: [
      "/catalog",
      "/neighbors",
      "/starsea",
      "/vignettes",
      "/hair-dyeing",
      "/flowers",
      "/furniture",
      "/plants",
      "/creatures",
      "/miscellaneous",
      "/clothing",
      "/dishes",
      { id: "recentActivity", family: "list", columns: 4, rows: 3 },
    ],
  },
  {
    visibility: "hidden @3xl/home:block",
    columns: 6,
    rowHeight: "5.375rem",
    artSize: "3.5rem",
    slots: [
      "/catalog",
      "/neighbors",
      "/starsea",
      "/vignettes",
      { id: "recentActivity", family: "list", columns: 2, rows: 3 },
      "/hair-dyeing",
      "/flowers",
      "/furniture",
      "/plants",
      "/creatures",
      "/miscellaneous",
      "/clothing",
      "/dishes",
    ],
  },
  {
    visibility: "hidden @5xl/home:block",
    columns: 9,
    rowHeight: "6.625rem",
    artSize: "4rem",
    slots: [
      "/catalog",
      "/neighbors",
      "/starsea",
      "/vignettes",
      "/hair-dyeing",
      "/flowers",
      { id: "recentActivity", family: "list", columns: 3, rows: 3 },
      "/furniture",
      "/plants",
      "/creatures",
      "/miscellaneous",
      "/clothing",
      "/dishes",
    ],
  },
] as const satisfies readonly DesktopLayout[];

export function layoutTiles(layout: DesktopLayout) {
  return layout.slots.flatMap<WidgetSlot | (typeof desktopApps)[number]>((slot) =>
    typeof slot === "string" ? desktopApps.filter((app) => app.to === slot) : [slot],
  );
}
