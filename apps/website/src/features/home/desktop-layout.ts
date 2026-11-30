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
type Slot = WidgetSlot | AppRoute | "remainingApps";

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
      { id: "search", family: "bar", columns: 3, rows: 1 },
      "remainingApps",
      { id: "calendar", family: "small", columns: 3, rows: 2 },
    ],
  },
  {
    visibility: "hidden @xs/home:block",
    columns: 4,
    rowHeight: "5.375rem",
    artSize: "3.5rem",
    slots: [
      { id: "search", family: "bar", columns: 4, rows: 1 },
      "/catalog",
      "/neighbors",
      "/starsea",
      "/vignettes",
      { id: "calendar", family: "small", columns: 4, rows: 2 },
      "remainingApps",
    ],
  },
  {
    visibility: "hidden @3xl/home:block",
    columns: 6,
    rowHeight: "5.375rem",
    artSize: "3.5rem",
    slots: [
      { id: "search", family: "bar", columns: 4, rows: 1 },
      { id: "calendar", family: "small", columns: 2, rows: 2 },
      "remainingApps",
    ],
  },
  {
    visibility: "hidden @5xl/home:block",
    columns: 9,
    rowHeight: "6.625rem",
    artSize: "4rem",
    slots: [
      { id: "search", family: "bar", columns: 4, rows: 1 },
      { id: "calendar", family: "large", columns: 5, rows: 4 },
      "remainingApps",
    ],
  },
] as const satisfies readonly DesktopLayout[];

export function layoutTiles(layout: DesktopLayout) {
  const tiles: (WidgetSlot | (typeof desktopApps)[number])[] = [];
  for (const slot of layout.slots) {
    if (slot === "remainingApps") {
      tiles.push(...desktopApps.filter((app) => !layout.slots.includes(app.to)));
    } else if (typeof slot === "string") {
      tiles.push(...desktopApps.filter((app) => app.to === slot));
    } else {
      tiles.push(slot);
    }
  }
  return tiles;
}
