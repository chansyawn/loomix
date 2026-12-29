import { GuideDialog } from "@/features/handbook/guide-dialog";
import { guidePages } from "@/features/handbook/guide-pages";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import type { AreaLoadDetail } from "./document";

export function areaLoadFields(
  load: AreaLoadDetail | undefined,
  label = m.area_load(),
): DetailField[] {
  if (!load) return [];
  const { value, defaultLimit } = load;
  const hint =
    defaultLimit === undefined
      ? undefined
      : m.area_load_hint({
          limit: formatCount(defaultLimit),
          share: (value / defaultLimit).toLocaleString(getLocale(), {
            style: "percent",
            maximumFractionDigits: 2,
          }),
        });
  return [
    {
      kind: "content",
      label,
      hint,
      value: (
        <div className="flex min-h-8 items-center gap-1 tabular-nums">
          {formatCount(value)}
          <GuideDialog subject={label} pages={[guidePages.capacity]} />
        </div>
      ),
    },
  ];
}
