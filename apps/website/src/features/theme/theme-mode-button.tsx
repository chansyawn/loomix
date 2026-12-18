import { m } from "@/paraglide/messages.js";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { usePreference } from "@/lib/use-preference";
import { isThemeMode, themeMode, themeModes } from "./theme-mode";

const options = {
  light: { label: m.light_mode, icon: SunIcon },
  dark: { label: m.dark_mode, icon: MoonIcon },
  system: { label: m.system_mode, icon: MonitorIcon },
};

export function ThemeModeButton() {
  const [mode, setThemeMode] = usePreference(themeMode);
  const { label, icon: CurrentIcon } = options[mode];
  const accessibleLabel = `${m.appearance()} · ${label()}`;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={accessibleLabel}
        title={accessibleLabel}
        render={<Button variant="ghost" size="icon" />}
      >
        <CurrentIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start">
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
