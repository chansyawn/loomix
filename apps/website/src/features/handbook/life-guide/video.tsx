import { useId, useLayoutEffect, useRef, useState } from "react";
import { LoaderCircleIcon, PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { resourceUrl } from "@/features/resources/reader";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import type { GuideSection } from "./search";
import { VideoProgress } from "./video-progress";
import styles from "./video.module.css";

type Playback = "playing" | "paused" | "ended" | "error";

function durationLabel(durationMs: number) {
  const seconds = Math.max(1, Math.round(durationMs / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function GuideVideo({
  video,
  title,
  page,
  onPlay,
}: {
  video: NonNullable<GuideSection["video"]>;
  title: string;
  page: number;
  onPlay: (video: HTMLVideoElement) => void;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const statusId = useId();
  const [playback, setPlayback] = useState<Playback>("paused");
  const [ready, setReady] = useState(false);
  const playing = playback === "playing";
  const failed = playback === "error";
  const loading = playing && !ready;
  const showVideo = ready && !failed;
  const aspectRatio = video.width / video.height;
  // 矮屏给单行标题、间距和进度条预留空间。
  const maxWidth = `max(14rem, calc((100cqh - 3.5rem) * ${aspectRatio}))`;

  useLayoutEffect(() => {
    const element = player.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting && !element.paused) element.pause();
    });
    const pauseWhenHidden = () => {
      if (document.hidden && !element.paused) element.pause();
    };
    observer.observe(element);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      if (!element.hasAttribute("src")) return;
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, []);

  async function togglePlayback() {
    const element = player.current;
    if (!element) return;
    if (!failed && !element.paused) {
      element.pause();
      return;
    }
    if (!element.hasAttribute("src") || failed) {
      setReady(false);
      element.src = resourceUrl(video.file);
    }
    if (element.ended) element.currentTime = 0;
    try {
      await element.play();
    } catch (error) {
      // 暂停和切换分页会中断尚未完成的播放请求。
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPlayback("error");
    }
  }

  function playbackAction() {
    if (failed) return { label: m.retry(), icon: RotateCcwIcon, text: m.retry() };
    if (playing)
      return {
        label: m.life_guide_pause_video({ title, page }),
        icon: loading ? LoaderCircleIcon : PauseIcon,
        text: loading ? m.loading() : undefined,
      };
    if (playback === "ended")
      return { label: m.life_guide_replay_video({ title, page }), icon: RotateCcwIcon };
    return {
      label: m.life_guide_play_video({ title, page }),
      icon: PlayIcon,
      text: ready ? undefined : durationLabel(video.durationMs),
    };
  }

  const { label, icon: Icon, text } = playbackAction();
  return (
    <div className={styles.frame} style={{ aspectRatio, maxWidth }} role="group" aria-label={title}>
      {/* Safari 会推迟加载不可见的视频，首帧就绪前用封面覆盖播放器。 */}
      <video
        ref={player}
        className="absolute inset-0 size-full object-contain"
        aria-hidden
        playsInline
        muted
        preload="none"
        onLoadedData={() => setReady(true)}
        onPlaying={() => setReady(true)}
        onPlay={({ currentTarget }) => {
          onPlay(currentTarget);
          setPlayback("playing");
        }}
        onPause={({ currentTarget }) => {
          if (!currentTarget.error) setPlayback(currentTarget.ended ? "ended" : "paused");
        }}
        onSeeked={({ currentTarget }) => {
          if (currentTarget.paused && !currentTarget.error)
            setPlayback(currentTarget.ended ? "ended" : "paused");
        }}
        onEnded={() => setPlayback("ended")}
        onError={() => setPlayback("error")}
      />
      {!showVideo && (
        <ResourceImage
          image={video.poster}
          variant="thumbnail"
          alt=""
          className="aspect-auto size-full"
          fallback={false}
        />
      )}
      <button
        type="button"
        className="group absolute inset-0 flex cursor-pointer items-start rounded-[inherit] p-2 focus-visible:control-focus"
        aria-label={label}
        aria-describedby={text ? statusId : undefined}
        onClick={togglePlayback}
      >
        <span className="inline-flex min-h-8 min-w-8 items-center justify-center gap-1.5 rounded-full bg-primary px-2 type-caption text-primary-foreground tabular-nums shadow-tooltip motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-pressed:translate-y-0.5">
          <Icon
            aria-hidden
            className={cn(
              "size-4",
              loading && "motion-safe:animate-spin",
              (Icon === PlayIcon || Icon === PauseIcon) && "fill-current",
            )}
          />
          {text && <span id={failed ? undefined : statusId}>{text}</span>}
        </span>
      </button>
      {failed && (
        <p
          id={statusId}
          role="status"
          className="pointer-events-none absolute inset-x-2 top-12 w-fit max-w-[calc(100%-1rem)] rounded-lg bg-background px-2 py-1 type-body wrap-anywhere text-destructive"
        >
          {m.life_guide_video_error()}
        </p>
      )}
      {showVideo && <VideoProgress player={player} playing={playing} onToggle={togglePlayback} />}
    </div>
  );
}
