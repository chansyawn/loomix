import { site } from "./site";

export function SiteMark({ className }: { className: string }) {
  return <img src={site.logo} alt="" className={`journal-sticker-sm ${className}`} />;
}
