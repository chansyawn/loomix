import { m } from "@/paraglide/messages.js";

export function minutesLabel(minutes: number) {
  if (!minutes) return "—";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && m.duration_hours({ count: hours }), rest && m.duration_minutes({ count: rest })]
    .filter(Boolean)
    .join(" ");
}
