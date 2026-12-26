import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import type { ListSort } from "../list-page/sort";
import type { SpawnVariant } from "@loomix/schema/starsea";

type ReadingState = {
  grid: { expanded: boolean; keyword: string };
  keyword: string;
  stories: number[];
  allCandidates: boolean;
  spawnVariant: SpawnVariant;
  breedingTarget: number | undefined;
  dyeGroups: number[];
  dyeRegion: number | undefined;
  zoom: number;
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
  const location = useRouterState({ select: ({ location }) => location });
  const [page] = useState({ pathname: location.pathname, initial });
  const locationKey = location.pathname === page.pathname ? location.state.__TSR_key : undefined;
  const id = locationKey && `${locationKey}:${section}`;
  const [value, setValue] = useState<ReadingState[Key]>(() =>
    id ? (snapshots.get(id)?.[key] ?? initial) : initial,
  );
  useLayoutEffect(() => {
    if (!id || (value === page.initial && !snapshots.has(id))) return;
    snapshots.set(id, { ...snapshots.get(id), [key]: value });
    if (snapshots.size > 100) snapshots.delete(snapshots.keys().next().value!);
  }, [id, key, value, page]);
  return [value, setValue] as const;
}
