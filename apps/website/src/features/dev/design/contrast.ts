function luminance(color: string) {
  if (!/^#(?:[\da-f]{3}){1,2}$/i.test(color)) return;
  const hex = color.length === 4 ? color.replace(/[\da-f]/gi, "$&$&") : color;
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrastRatio(background: string, foreground: string) {
  const surface = luminance(background);
  const ink = luminance(foreground);
  if (surface === undefined || ink === undefined) return;
  return (Math.max(surface, ink) + 0.05) / (Math.min(surface, ink) + 0.05);
}
