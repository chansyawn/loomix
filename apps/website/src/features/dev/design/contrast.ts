import { linearRgb } from "@/ui/lib/color";

function luminance(color: string) {
  if (!/^#(?:[\da-f]{3}){1,2}$/i.test(color)) return;
  const [red, green, blue] = linearRgb(color);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(background: string, foreground: string) {
  const surface = luminance(background);
  const ink = luminance(foreground);
  if (surface === undefined || ink === undefined) return;
  return (Math.max(surface, ink) + 0.05) / (Math.min(surface, ink) + 0.05);
}
