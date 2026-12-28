import { InfoIcon } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GuideInput } from "@loomix/schema/life-guide";
import { useResource } from "@/features/resources/use-resource";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTitle,
  AccordionTrigger,
} from "@/ui/components/accordion";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/components/tabs";
import { instructionTopics, type GuideTarget } from "./guide-pages";
import { loadGuide } from "./life-guide/data";
import { GuideInputSwitch, GuideSections } from "./life-guide/reader";
import type { GuideSection } from "./life-guide/search";
import { useGuideInput } from "./life-guide/use-guide-input";

// 整篇只讲一个主题时按小标题展开。连续同名分页通常是同一操作的多个步骤。
function dialogSections(topics: ReturnType<typeof instructionTopics>) {
  if (topics.length !== 1) return topics.map((topic) => topic.pages);
  const sections: GuideSection[][] = [];
  for (const page of topics[0]!.pages) {
    const previous = sections.at(-1);
    if (previous && previous[0]!.title === page.title) previous.push(page);
    else sections.push([page]);
  }
  return sections;
}

function GameRules({ pages }: { pages: readonly GuideTarget[] }) {
  const guide = useResource(loadGuide);
  const [preferred, setPreferred] = useState<GuideInput>();
  const input = useGuideInput(preferred);
  if (guide?.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="type-body text-muted-foreground">
          {m.handbook_error()}
        </p>
        <Button size="sm" onClick={guide.retry}>
          {m.retry()}
        </Button>
      </div>
    );
  const topics = guide?.status === "ready" ? instructionTopics(pages, guide.value, input) : [];
  const sections = dialogSections(topics);
  const first = sections[0]?.[0];
  if (!first)
    return (
      <p role="status" className="type-body text-muted-foreground">
        {guide?.status === "ready" ? m.handbook_no_results() : m.loading()}
      </p>
    );
  return (
    <div className="@container/reader grid min-w-0 gap-3 wrap-anywhere hyphens-auto [--guide-media-height:calc(100dvh-12rem)]">
      {topics.some((topic) => topic.switchable) && (
        <GuideInputSwitch input={input} onInput={setPreferred} />
      )}
      {sections.length === 1 ? (
        <GuideSections pages={sections[0]!} />
      ) : (
        <Accordion defaultValue={[first.id]}>
          {sections.map((parts) => (
            <AccordionItem key={parts[0]!.id} value={parts[0]!.id}>
              <AccordionTrigger>
                <AccordionTitle>{parts[0]!.title}</AccordionTitle>
              </AccordionTrigger>
              <AccordionContent>
                <GuideSections pages={parts} hideTitle />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
}

type GuideDialogProps = {
  pages?: readonly GuideTarget[];
} & (
  | { header: true; title?: string; subject?: never; localLabel?: string; children?: ReactNode }
  | { header?: false; subject: string; title?: never; localLabel?: never; children?: never }
);

export function GuideDialog({
  header,
  subject,
  title,
  pages,
  localLabel,
  children,
}: GuideDialogProps) {
  const portal = useContext(HeaderActionsContext);
  if (header && !portal) return null;
  const rules = pages?.length ? <GameRules pages={pages} /> : null;
  if (!rules && !children) return null;
  const label = title ?? (subject ? `${subject} · ${m.game_guide()}` : m.game_guide());
  const viewport = "-mx-3 min-h-0 min-w-0 overflow-y-auto overscroll-contain";
  const dialog = (
    <Dialog>
      <DialogTrigger
        aria-label={label}
        render={
          header ? (
            <HeaderAction label={label} iconOnly={!title}>
              <InfoIcon aria-hidden />
            </HeaderAction>
          ) : (
            <Button
              size="sm"
              iconOnly
              title={label}
              className="relative shrink-0 after:absolute after:-inset-1"
            >
              <InfoIcon aria-hidden />
            </Button>
          )
        }
      />
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{subject ?? label}</DialogTitle>
        </DialogHeader>
        {children && localLabel && rules ? (
          <Tabs defaultValue="local" className="min-h-0 min-w-0">
            <TabsList aria-label={label} className="mb-2">
              <TabsTrigger value="local">{localLabel}</TabsTrigger>
              <TabsTrigger value="rules">{m.game_rules()}</TabsTrigger>
            </TabsList>
            <TabsContent value="local" className={viewport}>
              <div className="px-3">{children}</div>
            </TabsContent>
            <TabsContent value="rules" className={viewport}>
              <div className="px-3">{rules}</div>
            </TabsContent>
          </Tabs>
        ) : (
          <div
            role="region"
            aria-label={label}
            tabIndex={0}
            className={`${viewport} px-3 focus-visible:control-focus-inset`}
          >
            {children ?? rules}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
  return header && portal ? createPortal(dialog, portal) : dialog;
}
