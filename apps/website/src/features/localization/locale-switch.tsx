import { LanguagesIcon } from "lucide-react";
import { getLocale, setLocale } from "@/paraglide/runtime.js";
import { m } from "@/paraglide/messages.js";
import { SidebarToolButton } from "@/features/site-shell/sidebar-tool-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
      <DropdownMenuContent side="top" align="start">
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
