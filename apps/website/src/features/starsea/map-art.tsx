function Ink({ id, color }: { id: string; color: string }) {
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feFlood floodColor={color} />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  );
}

export function MapArt() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <filter id="starsea-contours" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.62
                    0 0 0 0 0.80
                    0 0 0 0 0.86
                    0 0.58 0 0.25 -0.13"
          />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <Ink id="starsea-ink" color="var(--sky-ink)" />
        <Ink id="starsea-gate" color="var(--sky-gate)" />
        <Ink id="starsea-highlight" color="var(--sky-mark)" />
      </defs>
    </svg>
  );
}
