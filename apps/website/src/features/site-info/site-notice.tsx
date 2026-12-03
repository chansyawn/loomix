import { InfoIcon } from "lucide-react";

import { site } from "@/features/site-info/site";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { useDataSourceVersion } from "./data-source-version";

const siteNoticeLabel = "客户端数据与网站声明";
const licenseUrl = "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans";

function SiteNoticeSections() {
  const gameVersion = useDataSourceVersion();

  return (
    <>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">客户端数据</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>
            本站资料根据《星布谷地》客户端
            {gameVersion ? (
              <>
                {" "}
                <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-xs whitespace-nowrap text-foreground">
                  {gameVersion}
                </code>{" "}
              </>
            ) : null}
            的数据整理，实际内容以游戏内为准。
          </p>
          <p>
            客户端数据中可能包含尚未上线或尚未实装的内容。本站无意披露此类内容，如有发现，欢迎反馈。我们会在核实后第一时间移除相关内容。
          </p>
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-heading text-sm font-semibold">网站声明</h2>
        <div className="flex flex-col gap-2 text-sm/relaxed text-muted-foreground">
          <p>
            {site.name}
            是由《星布谷地》游戏爱好者维护的非官方工具与资料站。网站所涉及的公司名称、商标、产品等均为其各自所有者的资产，仅供识别。
          </p>
          <p>
            网站内使用的游戏图片、动画、音频、文本原文等素材，仅用于更好地展示和介绍游戏资料，其版权归属于上海米哈游网络科技股份有限公司及其关联公司或相应权利人。
          </p>
          <p>
            除非另有声明，网站其他原创内容采用
            <a href={licenseUrl} className="px-1 text-foreground underline underline-offset-2">
              CC BY-NC-SA 4.0
            </a>
            授权。
          </p>
        </div>
      </section>
    </>
  );
}

export function SiteNoticeFooter() {
  return (
    <footer aria-label={siteNoticeLabel} className="grid gap-4 border-t border-border pt-5">
      <SiteNoticeSections />
    </footer>
  );
}

export function SiteNoticePopover() {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={siteNoticeLabel}
        openOnHover
        render={<Button variant="ghost" size="icon" />}
      >
        <InfoIcon aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        aria-label={siteNoticeLabel}
        side="top"
        align="start"
        sideOffset={8}
        className="max-h-(--available-height) w-[min(24rem,var(--available-width))] overflow-y-auto"
      >
        <SiteNoticeSections />
      </PopoverContent>
    </Popover>
  );
}
