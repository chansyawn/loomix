import { MoonIcon, SunIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import type { StarseaSearch } from "./search";
import { isletTime } from "./spawns";
import type { StarseaIslet } from "./view";

type Hour = StarseaIslet["lockedHour"];

export function timeName(time: StarseaSearch["time"]) {
  if (!time) return m.starsea_all_day();
  return time === "night" ? m.starsea_night() : m.starsea_day();
}

export function isletTimeName(hour: Hour) {
  return timeName(isletTime(hour));
}

export function IsletTime({ hour, compact }: { hour: Hour; compact?: boolean }) {
  const Icon = isletTime(hour) === "night" ? MoonIcon : SunIcon;
  const label = isletTimeName(hour);
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 align-middle"
      title={compact ? label : undefined}
    >
      <Icon aria-hidden className="size-3.5" />
      <span className={compact ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}
