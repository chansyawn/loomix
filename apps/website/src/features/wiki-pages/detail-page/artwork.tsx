import { ZoomInIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/ui/components/dialog";
import { ResourceImage, ResourcePhoto } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

type ArtworkProps = { image: string | null; alt: string };

export function DetailPhoto({
  image,
  alt,
  thumbnail = false,
}: ArtworkProps & { thumbnail?: boolean }) {
  const frame = useRef<HTMLSpanElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    const photo = frame.current?.querySelector("img");
    if (!photo) return;
    const measure = () => {
      if (photo.naturalWidth > 320) setPreview(image);
    };
    if (photo.complete) measure();
    else photo.addEventListener("load", measure);
    return () => photo.removeEventListener("load", measure);
  }, [image]);
  return (
    <span ref={frame} className="absolute inset-0 drop-shadow-photo">
      <ResourcePhoto image={image} alt={alt} eager={!thumbnail} />
      {image && preview === image && (
        <Dialog>
          <DialogTrigger
            aria-label={`${m.zoom_in()} · ${alt}`}
            className={cn(
              "group absolute inset-0 cursor-zoom-in items-end justify-end",
              thumbnail ? "flex" : "hidden sm:flex",
            )}
          >
            <span className="m-2 grid size-7 place-items-center rounded-full bg-background text-foreground group-hover:opacity-100 group-focus-visible:opacity-100 group-focus-visible:control-focus motion-safe:transition-opacity [@media(hover:hover)]:opacity-0">
              <ZoomInIcon aria-hidden="true" className="size-4" />
            </span>
          </DialogTrigger>
          <DialogContent className={thumbnail ? "sm:max-w-132" : "sm:max-w-5xl"}>
            <DialogTitle>{alt}</DialogTitle>
            <ResourceImage
              image={image}
              alt={alt}
              variant="illustration"
              eager
              className="rounded-panel [&_img]:h-auto [&_img]:max-h-[calc(100dvh-8rem)]"
            />
          </DialogContent>
        </Dialog>
      )}
    </span>
  );
}

export function DetailSticker({
  image,
  alt,
  backdrop,
  compact,
}: ArtworkProps & { backdrop: ReactNode; compact?: boolean }) {
  return (
    <>
      {backdrop}
      <ResourceImage
        image={image}
        alt={alt}
        eager
        className={cn("absolute", compact ? "size-3/4" : "size-[96%]")}
      />
    </>
  );
}
