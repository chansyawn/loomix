import { Link } from "@tanstack/react-router";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { Button } from "@/ui/components/button";

export function SiteNotFound() {
  return (
    <PageNotFound
      title="404 · 页面未找到"
      description="你访问的页面不存在，或者已经被移动。"
      action={
        <Button nativeButton={false} render={<Link to="/" />}>
          返回首页
        </Button>
      }
    />
  );
}
