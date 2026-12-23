import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { TagLink } from "@/features/entry-relations/links";
import { omnidexNavigation } from "@/features/omnidex/list-navigation";
import { ScrollableMenu } from "@/ui/components/scrollable-menu";
import { ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { Section } from "./section";

export function ScrollExamples() {
  const { title, items } = omnidexNavigation;
  const [category, setCategory] = useState("");
  return (
    <Section title="ScrollStrip · ScrollableMenu · ScrollButton">
      <div className="flex max-w-64 flex-col gap-3">
        <ScrollStrip label={title} tabIndex={0} className="-mx-1">
          <div className="items-center gap-2">
            {items.map(({ to, title }) => (
              <TagLink key={to} name={title} destination={{ to }} />
            ))}
          </div>
        </ScrollStrip>
        <ListChoiceToggle
          label={title}
          allLabel={items[0].title}
          options={items.slice(1).map(({ to, title }) => ({ value: to, label: title }))}
          value={category}
          onChange={setCategory}
        />
        <div data-sidebar="sidebar" className="flex h-44 flex-col rounded-xl px-2 pt-2">
          <ScrollableMenu data-sidebar="content" className="flex-1" label={title}>
            <div data-sidebar="group">
              {items.map(({ to, title, icon: Icon }) => (
                <Link key={to} to={to} data-sidebar="menu-button">
                  <Icon aria-hidden="true" className="shrink-0" strokeWidth={2.3} />
                  <span className="truncate">{title}</span>
                </Link>
              ))}
            </div>
          </ScrollableMenu>
        </div>
      </div>
    </Section>
  );
}
