import { sortOptions } from "./search";
import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "@/features/omnidex/display/item-display-card";
import { PackageIcon, SparklesIcon } from "lucide-react";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import type { MiscellaneousSearch } from "./search";

export const title = m.nav_miscellaneous;
type Tab = MiscellaneousSearch["view"];

function tabs(): PageTab<Tab>[] {
  return [
    { value: "items", label: m.materials(), icon: <PackageIcon /> },
    {
      value: "utilities",
      label: m.utility_item(),
      icon: <SparklesIcon />,
    },
  ];
}

export function listPresentation(tab: Tab) {
  const label = tab === "utilities" ? m.utility_item() : title();
  const entry = {
    unit: m.misc_unit({ label }),
    searchLabel: m.search_name({ label }),
    placeholder: m.filter_search_text({ label }),
  };
  return {
    title: title(),
    tabs: tabs(),
    options: sortOptions(),
    ...entry,
    ...itemDisplayPresentation({ showSubtitle: false }),
    virtualCardSize: undefined,
  };
}
