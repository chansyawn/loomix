import { Kbd } from "@/ui/components/kbd";
import { cn } from "@/ui/lib/utils";
import { keyLabel } from "./page-text";
import type { GuideSection } from "./search";

export function GuideInstructions({ body }: Pick<GuideSection, "body">) {
  return body.map(({ key, text, highlight, italic }, index) => (
    <span key={index} className={cn(highlight && "font-semibold text-link", italic && "italic")}>
      {key ? <Kbd className="mx-0.5">{keyLabel(text)}</Kbd> : text}
    </span>
  ));
}
