import { useLayoutEffect, useRef, type RefObject } from "react";
import { m } from "@/paraglide/messages.js";
import styles from "./video.module.css";

export function VideoProgress({
  player,
  playing,
  onToggle,
}: {
  player: RefObject<HTMLVideoElement | null>;
  playing: boolean;
  onToggle: () => void;
}) {
  const slider = useRef<HTMLInputElement>(null);
  const resume = useRef(false);

  useLayoutEffect(() => {
    const element = player.current;
    const input = slider.current;
    if (!element || !input) return;
    // 短演示仅靠 timeupdate 会有明显跳动。播放时逐帧同步滑块，暂停后只跟随拖动更新。
    const update = () => {
      if (!Number.isFinite(element.duration) || element.duration <= 0) return;
      const progress = (element.currentTime / element.duration) * 100;
      input.valueAsNumber = progress;
      input.style.setProperty("--progress", `${progress}%`);
    };
    let animation = 0;
    function tick() {
      update();
      animation = requestAnimationFrame(tick);
    }
    update();
    if (playing) animation = requestAnimationFrame(tick);
    else element.addEventListener("timeupdate", update);
    return () => {
      cancelAnimationFrame(animation);
      element.removeEventListener("timeupdate", update);
    };
  }, [player, playing]);

  return (
    <input
      ref={slider}
      type="range"
      className={styles.progress}
      aria-label={m.life_guide_video_progress()}
      min={0}
      max={100}
      defaultValue={0}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        const element = player.current;
        if (!element) return;
        resume.current = !element.paused;
        element.pause();
      }}
      onChange={({ currentTarget }) => {
        const element = player.current;
        if (!element || !Number.isFinite(element.duration)) return;
        currentTarget.style.setProperty("--progress", `${currentTarget.value}%`);
        element.currentTime = (element.duration * currentTarget.valueAsNumber) / 100;
      }}
      onPointerUp={() => {
        const element = player.current;
        if (resume.current && element?.paused && !element.ended) onToggle();
        resume.current = false;
      }}
      onPointerCancel={() => {
        resume.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) onToggle();
      }}
    />
  );
}
