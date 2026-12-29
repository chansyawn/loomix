import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import type { FertilizerEffect } from "@loomix/schema/fertilizer-blend";
import type { ListSort } from "../list-page/sort";

type ReadingState = {
  expanded: boolean;
  grid: { expanded: boolean; keyword: string };
  keyword: string;
  creatureGroup: string;
  ingredientFilter: "" | FertilizerEffect;
  stories: number[];
  expandedRows: Record<string, boolean>;
  paymentNeighbors: number[];
  allCandidates: boolean;
  breedingTarget: number | undefined;
  dyeGroups: number[];
  dyeRegion: number | undefined;
  zoom: number;
  angle: number;
  sort: ListSort;
  accordion: { hash: string; value: string[] };
  searchExpansion: { hash: string; search: string; value?: string[] };
};

type ReadingPosition = { id: string | undefined; section: string };

export function createReadingHistory() {
  const snapshots = new Map<string, Map<string, Partial<ReadingState>>>();

  function restore<Key extends keyof ReadingState>(
    { id, section }: ReadingPosition,
    key: Key,
    initial: ReadingState[Key],
    previous?: { section: string; value: ReadingState[Key] },
  ) {
    const saved = id ? snapshots.get(id)?.get(section) : undefined;
    // 取消选择时保存的值也可能是 undefined。
    if (saved && key in saved) return saved[key] as ReadingState[Key];
    return previous?.section === section ? previous.value : initial;
  }

  function save<Key extends keyof ReadingState>(
    { id, section }: ReadingPosition,
    key: Key,
    value: ReadingState[Key],
  ) {
    if (!id) return;
    const sections = snapshots.get(id) ?? new Map<string, Partial<ReadingState>>();
    sections.set(section, { ...sections.get(section), [key]: value });
    snapshots.set(id, sections);
    if (snapshots.size > 100) snapshots.delete(snapshots.keys().next().value!);
  }

  return { restore, save };
}

const readingHistory = createReadingHistory();

export function useReadingState<Key extends keyof ReadingState>(
  key: Key,
  initial: ReadingState[Key],
  section = "",
) {
  const location = useRouterState({ select: ({ location }) => location });
  const [pathname] = useState(location.pathname);
  const id = location.pathname === pathname ? location.state.__TSR_key : undefined;
  const [record, setRecord] = useState({ id, section });
  const [value, setValue] = useState(() => readingHistory.restore(record, key, initial));

  // 同一路由切换页签时组件可能继续挂载。新记录继承当前值，前进和后退先恢复目标记录。
  let current = value;
  if (id && (record.id !== id || record.section !== section)) {
    const next = { id, section };
    setRecord(next);
    current = readingHistory.restore(next, key, initial, { section: record.section, value });
    if (current !== value) setValue(current);
  }
  useLayoutEffect(() => {
    readingHistory.save({ id, section }, key, value);
  }, [id, section, key, value]);
  return [current, setValue] as const;
}
