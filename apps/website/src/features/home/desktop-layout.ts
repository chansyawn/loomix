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
  minWidth: number;
  columns: number;
  rowHeight: string;
  artSize: string;
  slots: readonly Slot[];
}

export const desktopLayouts = [
  {
    minWidth: 0,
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
    minWidth: 320,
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
    minWidth: 960,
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

const widestFirst = [...desktopLayouts].reverse();

export function layoutForWidth(width: number) {
  return widestFirst.find((layout) => width >= layout.minWidth) ?? desktopLayouts[0];
}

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
