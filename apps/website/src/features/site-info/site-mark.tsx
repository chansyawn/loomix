import mark from "@/assets/home/mark.webp";
import styles from "./site-mark.module.css";

export function SiteMark({ className }: { className: string }) {
  return (
    <img
      src={mark}
      alt=""
      className={`${styles.mark} shrink-0 -rotate-6 object-contain journal-sticker ${className}`}
    />
  );
}
