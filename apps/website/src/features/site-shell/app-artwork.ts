const artwork = import.meta.glob<string>("../../assets/home/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

export function appArtwork(path: string) {
  return artwork[`../../assets/home${path}.webp`];
}
