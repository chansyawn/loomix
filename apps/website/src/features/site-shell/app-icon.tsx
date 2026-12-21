import type { AppArtwork } from "./app-artwork";

export function AppIcon({ artwork, className }: { artwork: AppArtwork; className: string }) {
  return (
    <span
      className={`grid place-items-center rounded-[31%] border-(--sticker-edge) ${className}`}
      style={{ backgroundColor: artwork.color }}
    >
      <img
        key={artwork.src}
        src={artwork.src}
        alt=""
        className="size-4/5 object-contain"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
    </span>
  );
}
