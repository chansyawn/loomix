import { m } from "@/paraglide/messages.js";

export function landingLevelName(level: number) {
  const names = [m.islet_normal, m.islet_rich, m.islet_abundant];
  return names[level - 1]?.() ?? m.number_level({ level });
}
