import { parseEvents } from "./model";

export const siteEvents = parseEvents([
  {
    id: "open-beta",
    title: "公测开启",
    kind: "point",
    at: "2026-12-04T09:00:00+08:00",
  },
]);
