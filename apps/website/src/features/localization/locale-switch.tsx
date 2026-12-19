import { LanguagesIcon } from "lucide-react";
import { getLocale, setLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { SidebarToolButton } from "@/features/site-shell/sidebar-tool-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { languageNames, locales } from "./locales";

export function LocaleSwitch() {
  const current = getLocale();
  const label = `${m.language()} · ${languageNames[current]}`;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<SidebarToolButton label={label} />}>
        <LanguagesIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-max">
        <DropdownMenuGroup>
          {locales.map((locale) => (
            <DropdownMenuItem
              key={locale}
              disabled={locale === current}
              onClick={() => setLocale(locale)}
            >
              <span lang={locale}>{languageNames[locale]}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
