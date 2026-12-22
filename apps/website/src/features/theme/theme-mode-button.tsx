import { m } from "@/paraglide/messages.js";
import { useHydrated } from "@tanstack/react-router";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { SidebarToolMenu } from "@/features/site-shell/sidebar-tool-menu";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/ui/components/dropdown-menu";
import { usePreference } from "@/lib/use-preference";
import { isThemeMode, themeMode, themeModes } from "./theme-mode";

const options = {
  light: { label: m.light_mode, icon: SunIcon },
  dark: { label: m.dark_mode, icon: MoonIcon },
  system: { label: m.system_mode, icon: MonitorIcon },
};

export function ThemeModeButton() {
  const [mode, setThemeMode] = usePreference(themeMode);
  const hydrated = useHydrated();
  return (
    <SidebarToolMenu
      label={m.appearance()}
      value={hydrated ? options[mode].label() : undefined}
      icon={
        <>
          <SunIcon aria-hidden="true" className="hidden in-data-[theme-mode=light]:block" />
          <MoonIcon aria-hidden="true" className="hidden in-data-[theme-mode=dark]:block" />
          <MonitorIcon
            aria-hidden="true"
            className="in-data-[theme-mode=dark]:hidden in-data-[theme-mode=light]:hidden"
          />
        </>
      }
    >
      <DropdownMenuRadioGroup
        aria-label={m.appearance()}
        value={mode}
        onValueChange={(value: unknown) => {
          if (isThemeMode(value)) setThemeMode(value);
        }}
      >
        {themeModes.map((value) => {
          const { icon: Icon, label } = options[value];
          return (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              <Icon aria-hidden="true" />
              {label()}
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>
    </SidebarToolMenu>
  );
}
