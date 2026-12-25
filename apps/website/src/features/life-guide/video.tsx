import { useState } from "react";
import { CirclePlayIcon, VideoOffIcon } from "lucide-react";
import type { GuideView } from "@loomix/schema/website-resources";
import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { m } from "@/paraglide/messages.js";

function attachPlayer(player: HTMLVideoElement | null) {
  if (!player) return;
  player.src = player.dataset.file!;
  player.focus({ preventScroll: true });
  void player.play().catch(() => {
    // 浏览器禁止自动起播时，仍可通过原生控件继续。
  });
  return () => {
    player.pause();
    player.removeAttribute("src");
    player.load();
  };
}

export function GuideVideo({
  video,
  title,
  active,
  onActivate,
}: {
  video: GuideView["videos"][number];
  title: string;
  active: boolean;
  onActivate: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const { media, durationMs, width, height } = video;
  if (!media)
    return (
      <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 type-body text-muted-foreground">
        <VideoOffIcon aria-hidden className="size-4 shrink-0" />
        {m.life_guide_video_missing()}
      </div>
    );
  const seconds = Math.ceil(durationMs / 1000);
  const label = m.life_guide_play({ title });
  return (
    <div
      style={{ aspectRatio: `${width}/${height}` }}
      className="relative w-full overflow-hidden rounded-xl bg-muted"
    >
      {active && failed ? (
        <div
          role="alert"
          className="flex size-full flex-col items-center justify-center gap-2 p-2 text-center type-body"
        >
          {m.life_guide_video_error()}
          <Button size="sm" onClick={() => setFailed(false)}>
            {m.retry()}
          </Button>
        </div>
      ) : active ? (
        <video
          ref={attachPlayer}
          data-file={resourceUrl(media.file)}
          poster={resourceUrl(media.poster)}
          aria-label={label}
          controls
          playsInline
          className="size-full"
          onError={() => setFailed(true)}
        />
      ) : (
        <button
          type="button"
          className="group relative block size-full cursor-pointer focus-visible:control-focus-inset"
          aria-label={label}
          onClick={() => {
            setFailed(false);
            onActivate();
          }}
        >
          <ResourceImage
            image={media.poster}
            alt=""
            variant="thumbnail"
            className="aspect-auto size-full"
          />
          <span className="absolute inset-0 grid place-items-center bg-black/15 text-white group-hover:bg-black/25">
            <CirclePlayIcon aria-hidden className="size-14 drop-shadow-md" />
          </span>
          <span className="absolute inset-e-3 bottom-3 rounded-md bg-black/70 px-2 py-1 type-caption text-white tabular-nums">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        </button>
      )}
    </div>
  );
}
