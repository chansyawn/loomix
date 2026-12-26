import { m } from "@/paraglide/messages.js";

export function keyLabel(key: string) {
  switch (key) {
    case "LeftMouse":
      return m.life_guide_left_click();
    case "RightMouse":
      return m.life_guide_right_click();
    case "Leave":
      return m.life_guide_leave();
    case "LeftShift":
      return m.life_guide_left_shift();
    case "Escape":
      return "Esc";
    default:
      return key;
  }
}
