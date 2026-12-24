import { loadPageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { loadBirthdays } from "./birthdays";
import type { NeighborsData } from "./view";

export type { NeighborDetail, NeighborsData } from "./view";

export async function loadNeighbors(request: typeof fetch = fetch) {
  const [view, dates] = await Promise.all([
    loadPageView<NeighborsData>("neighbors/index", request),
    loadBirthdays(request).catch(() => []),
  ]);
  const birthdays: Partial<Record<number, string>> = {};
  for (const { id, month, day } of dates) birthdays[id] = m.month_day({ month, day });
  return { view, birthdays };
}
