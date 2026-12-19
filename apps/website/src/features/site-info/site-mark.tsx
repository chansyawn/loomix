import mark from "@/assets/home/mark.webp";

export function SiteMark({ className }: { className: string }) {
  return (
    <img
      src={mark}
      alt=""
      className={`shrink-0 -rotate-6 object-contain journal-sticker ${className}`}
    />
  );
}
