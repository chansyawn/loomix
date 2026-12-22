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

export function ImageFilters() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      className="pointer-events-none absolute"
    >
      <defs>
        <filter id="journal-ink" colorInterpolationFilters="sRGB">
          <feFlood floodColor="var(--foreground)" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <StickerFilter id="journal-sticker" radius={2} />
        <StickerFilter id="journal-sticker-sm" radius={1} />
      </defs>
    </svg>
  );
}
