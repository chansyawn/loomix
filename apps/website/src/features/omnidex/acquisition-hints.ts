import type { AcquisitionHint } from "@loomix/schema/catalog";

// 玩法推导出的补充说明没有客户端提示 ID，只在显示时加入。
export type DisplayHint = AcquisitionHint | { sourceId?: never; label: string };

export function hintLabels(hints?: readonly DisplayHint[] | null) {
  return [...new Set(hints?.flatMap(({ label }) => (label ? [label] : [])))];
}
