import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { Button } from "@/ui/components/button";

export function SiteNotFound() {
  return (
    <PageNotFound
      title={`404 · ${m.not_found()}`}
      description={m.not_found_description()}
      action={
        <Button nativeButton={false} render={<Link to="/" />}>
          {m.back_home()}
        </Button>
      }
    />
  );
}
