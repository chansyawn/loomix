import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "@/features/omnidex/item-display-card";
import { PackageIcon, SparklesIcon } from "lucide-react";
import type { ListTab } from "@/features/wiki-pages/list-page/page";
import type { MiscellaneousSearch } from "./search";

export const title = m.nav_miscellaneous;
type Tab = MiscellaneousSearch["tab"];

export function miscellaneousTabs(counts?: Record<Tab, number>): ListTab<Tab>[] {
  return [
    { value: "items", label: m.materials(), icon: <PackageIcon />, count: counts?.items },
    {
      value: "utilities",
      label: m.utility_item(),
      icon: <SparklesIcon />,
      count: counts?.utilities,
    },
  ];
}

export function listPresentation(tab: Tab) {
  const label = tab === "utilities" ? m.utility_item() : title();
  const entry = {
    label,
    unit: m.misc_unit({ label }),
    searchLabel: m.search_name({ label }),
    placeholder: m.filter_search_text({ label }),
  };
  return {
    ...entry,
    ...itemDisplayPresentation({ showSubtitle: false }),
  };
}
