import { loadPageView } from "@/features/resources/page-view";
import { m } from "@/paraglide/messages.js";
import { loadBirthdays } from "./birthdays";
import type { NeighborsData, NeighborSummary } from "./view";

export type { NeighborDetail, NeighborsData } from "./view";

function neighborSources(request: typeof fetch) {
  return Promise.all([
    loadPageView<NeighborsData>("neighbors/index", request),
    loadBirthdays(request).catch(() => []),
  ]);
}

export async function loadNeighbors(request: typeof fetch = fetch) {
  const [view, dates] = await neighborSources(request);
  const birthdays: Partial<Record<number, string>> = {};
  for (const { id, month, day } of dates) birthdays[id] = m.month_day({ month, day });
  return { view, birthdays };
}

export type NeighborDirectory = Partial<
  Record<number, Pick<NeighborSummary, "name" | "aliases"> & { avatar: string | null }>
>;

export async function loadNeighborDirectory(
  request: typeof fetch = fetch,
): Promise<NeighborDirectory> {
  const [view, dates] = await neighborSources(request);
  // 名册提供完整的姓名和别名。生日资料只补充头像，未收录生日的友邻仍可检索。
  const avatars = new Map(dates.map(({ id, avatar }) => [id, avatar]));
  return Object.fromEntries(
    view.data.neighbors.map(({ id, name, aliases }) => [
      id,
      { name, aliases, avatar: avatars.get(id) ?? null },
    ]),
  );
}
