import { useNavigate, useRouterState } from "@tanstack/react-router";
import { BlocksIcon, LayoutPanelTopIcon, PaletteIcon } from "lucide-react";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { m } from "@/paraglide/messages.js";
import { TabsContent } from "@/ui/components/tabs";
import { Components } from "./components";
import { Patterns } from "./patterns";
import { Theme } from "./theme";

export function DesignPage() {
  const navigate = useNavigate();
  const section = useRouterState({
    select: ({ location: { search } }) =>
      "section" in search && typeof search.section === "string" ? search.section : "theme",
  });
  const tabs = [
    { value: "theme", label: m.design_theme(), icon: <PaletteIcon />, panel: <Theme /> },
    {
      value: "components",
      label: m.design_components(),
      icon: <BlocksIcon />,
      panel: <Components />,
    },
    {
      value: "patterns",
      label: m.design_patterns(),
      icon: <LayoutPanelTopIcon />,
      panel: <Patterns />,
    },
  ];
  const current = tabs.find((tab) => tab.value === section) ?? tabs[0]!;
  return (
    <PageFrame title={m.design_system()}>
      <PageTabs
        label={m.design_system()}
        tabs={tabs}
        view={current.value}
        onViewChange={(value) =>
          void navigate({
            to: ".",
            search: () => (value === "theme" ? {} : { section: value }),
          })
        }
      >
        <TabsContent key={current.value} value={current.value} className="mt-2 min-w-0">
          {current.panel}
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}
