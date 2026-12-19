function StickerFilter({ id, radius }: { id: string; radius: 1 | 2 }) {
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius={radius} result="expanded" />
      <feFlood floodColor="var(--sticker-edge)" />
      <feComposite in2="expanded" operator="in" result="outline" />
      <feMerge>
        <feMergeNode in="outline" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}

export function StickerFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      className="pointer-events-none absolute"
    >
      <defs>
        <StickerFilter id="journal-sticker" radius={1} />
        <StickerFilter id="journal-sticker-lg" radius={2} />
      </defs>
    </svg>
  );
}
