import { cn } from "@/ui/lib/utils";
import { ImageOffIcon } from "lucide-react";
import { useId, useState } from "react";
import { resourceUrl } from "@/features/resources/reader";

const swatchPaths = {
  group:
    "M 5 53 C 5 35 18 20 31 12 C 42 5 50 8 61 9 C 73 10 83 10 90 7 C 94 5 95 9 95 15 C 96 26 97 37 96 49 C 96 65 87 80 75 89 C 64 97 51 99 39 94 C 21 88 5 71 5 53 Z",
  color:
    "M 13 12 C 23 10 32 6 44 6 C 55 6 63 10 66 17 C 69 22 74 19 80 20 C 90 22 96 30 96 40 C 96 49 90 53 89 57 C 87 62 91 66 90 73 C 89 83 80 90 68 94 C 56 98 43 96 36 89 C 32 85 32 80 29 78 C 25 75 19 77 13 72 C 3 65 3 51 8 40 C 13 31 22 26 18 21 C 15 17 10 14 13 12 Z",
};

export function SwatchFace({
  shape,
  color,
  image,
  material = false,
  scaleOutline = false,
  className,
}: {
  shape: "group" | "color";
  color: string;
  image?: string | null;
  material?: boolean;
  scaleOutline?: boolean;
  className?: string;
}) {
  const clipId = useId();
  const [failedImage, setFailedImage] = useState<string>();
  const preview = image && failedImage !== image ? image : null;
  const path = swatchPaths[shape];
  return (
    <svg
      aria-hidden="true"
      viewBox={scaleOutline ? "-2 -2 104 104" : "0 0 100 100"}
      className={cn(
        "inline-block flex-none align-middle",
        shape === "group" ? "size-7.5" : "size-9",
        className,
      )}
    >
      <path d={path} className="fill-background" />
      {!material && <path d={path} fill={color} />}
      {preview ? (
        <>
          <defs>
            <clipPath id={clipId}>
              <path d={path} />
            </clipPath>
          </defs>
          <image
            href={resourceUrl(preview)}
            width={100}
            height={100}
            clipPath={`url(#${clipId})`}
            onError={() => setFailedImage(preview)}
          />
        </>
      ) : material ? (
        <ImageOffIcon x={28} y={28} size={44} className="text-muted-foreground" />
      ) : null}
      <path
        data-slot="swatch-outline"
        d={path}
        className={cn(
          "fill-none stroke-[color-mix(in_oklab,var(--ring)_40%,var(--background))] [stroke-linejoin:round]",
          scaleOutline ? "stroke-9" : "stroke-3 [vector-effect:non-scaling-stroke]",
        )}
      />
    </svg>
  );
}
