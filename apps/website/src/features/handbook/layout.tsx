import { useRouterState } from "@tanstack/react-router";
import { m } from "@/paraglide/messages.js";
import { PageFrame } from "@/features/wiki-pages/page-frame";
import { PageTabs } from "@/features/wiki-pages/page-tabs";
import { Skeleton } from "@/ui/components/skeleton";
import { TabsContent } from "@/ui/components/tabs";
import { handbookSearchSchema } from "./search";
import styles from "./handbook.module.css";

export function handbookTabs() {
  return [
    { value: "activities" as const, label: m.handbook_activities() },
    { value: "guide" as const, label: m.game_guide() },
  ];
}

export function HandbookLoading() {
  const search = handbookSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  return (
    <PageFrame title={m.nav_handbook()} loading>
      <PageTabs label={m.nav_handbook()} tabs={handbookTabs()} loading view={search.view}>
        <TabsContent value={search.view}>
          <div
            className={styles.workspace}
            data-handbook-reading={!!(search.activity || search.page)}
          >
            <div className={styles.directory}>
              <Skeleton className="h-8 w-full shrink-0" />
              <div className="grid gap-2 overflow-hidden">
                {Array.from({ length: 7 }, (_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            </div>
            <div className={styles.reader}>
              <div className={styles.heading}>
                <Skeleton className="h-8 w-2/5" />
              </div>
              <Skeleton className="aspect-video w-full" />
            </div>
          </div>
        </TabsContent>
      </PageTabs>
    </PageFrame>
  );
}
