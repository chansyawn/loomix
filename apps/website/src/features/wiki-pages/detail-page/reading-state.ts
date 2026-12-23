import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import type { ListSort } from "../list-page/sort";

type ReadingState = {
  grid: { expanded: boolean; keyword: string };
  keyword: string;
  stories: number[];
  allCandidates: boolean;
  dyeRegion: number | undefined;
  starseaZoom: number;
  sort: ListSort;
  accordion: { hash: string; value: string[] };
  searchExpansion: { hash: string; search: string; value?: string[] };
};

const snapshots = new Map<string, Partial<ReadingState>>();

export function useReadingState<Key extends keyof ReadingState>(
  key: Key,
  initial: ReadingState[Key],
  section = "",
) {
  const locationKey = useRouterState({ select: ({ location }) => location.state.__TSR_key });
  const id = `${locationKey}:${section}`;
  const [defaultValue] = useState(initial);
  const [value, setValue] = useState<ReadingState[Key]>(() => snapshots.get(id)?.[key] ?? initial);
  useLayoutEffect(() => {
    if (!locationKey || (value === defaultValue && !snapshots.has(id))) return;
    snapshots.set(id, { ...snapshots.get(id), [key]: value });
    if (snapshots.size > 100) snapshots.delete(snapshots.keys().next().value!);
  }, [id, key, locationKey, value, defaultValue]);
  return [value, setValue] as const;
}
