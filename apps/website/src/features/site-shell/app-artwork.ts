const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

const palette = {
  sand: "#e7cfaa",
  mint: "#b8d1cf",
  peach: "#eac2aa",
  lilac: "#d5c5d8",
  leaf: "#b8cb93",
};

const tileColors: Record<string, string> = {
  "/clothing": palette.sand,
  "/construction": palette.mint,
  "/creatures": palette.mint,
  "/dishes": palette.peach,
  "/fertilizer": palette.sand,
  "/flowers": palette.lilac,
  "/furniture": palette.mint,
  "/hair-dyeing": palette.lilac,
  "/life-guide": palette.lilac,
  "/miscellaneous": palette.sand,
  "/neighbors": palette.peach,
  "/omnidex": palette.leaf,
  "/plants": palette.leaf,
  "/shops": palette.peach,
  "/seasons": palette.sand,
  "/starmigo-market": palette.mint,
  "/starsea": palette.mint,
  "/vignettes": palette.leaf,
};

export function appArtwork(path: string) {
  const src = artwork[`../../assets/home${path}.webp`];
  const color = tileColors[path];
  return src && color ? { src, color } : undefined;
}

export type AppArtwork = NonNullable<ReturnType<typeof appArtwork>>;
