import { LanguagesIcon } from "lucide-react";
import { getLocale, setLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { SidebarToolMenu } from "@/features/site-shell/sidebar-tool-menu";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/ui/components/dropdown-menu";
import { languageNames, locales } from "./locales";

export function LocaleSwitch() {
  const current = getLocale();
  return (
    <SidebarToolMenu
      label={m.language()}
      value={languageNames[current]}
      icon={<LanguagesIcon aria-hidden="true" />}
    >
      <DropdownMenuRadioGroup
        aria-label={m.language()}
        value={current}
        onValueChange={(value: unknown) => {
          const next = locales.find((locale) => locale === value);
          if (next && next !== current) void setLocale(next);
        }}
      >
        {locales.map((locale) => (
          <DropdownMenuRadioItem key={locale} value={locale} closeOnClick>
            <span lang={locale}>{languageNames[locale]}</span>
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </SidebarToolMenu>
  );
}
