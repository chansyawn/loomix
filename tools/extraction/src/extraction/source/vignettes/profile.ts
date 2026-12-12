export const vignetteTables = { gameplay: 295, architectLevels: 296, rules: 297, display: 298 };
export const vignetteHintsFile = "vignette-hints.json";

export const vignetteFields = {
  gameplay: {
    name: 1,
    discoveryKey: 2,
    footprint: 4,
    stars: 5,
    site: 6,
    requirements: 10,
    objectRule: 11,
    creature: 12,
    neighbor: 14,
    preview: 17,
  },
  rule: { text: 3 },
  display: { name: 1, image: 3, order: 4, ground: 5, labels: 6, requirements: 7, rules: 8 },
} as const;
