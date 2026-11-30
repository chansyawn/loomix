import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { isThemeMode, themeModes, useThemeMode } from "./theme-mode";

const options = {
  light: { label: "浅色", icon: SunIcon },
  dark: { label: "暗色", icon: MoonIcon },
  system: { label: "跟随系统", icon: MonitorIcon },
};

export function ThemeModeButton() {
  const { mode, setThemeMode } = useThemeMode();
  const { label, icon: CurrentIcon } = options[mode];
  const accessibleLabel = `外观 · ${label}`;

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
          aria-label="外观"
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
                {label}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
