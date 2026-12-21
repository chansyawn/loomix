import type { ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { WifiOffIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/ui/components/empty";

type PageMessage = { title: string; description?: string; action?: ReactNode; icon?: ReactNode };

export function PageEmpty({ title, description, action, icon }: PageMessage) {
  return (
    <Empty className="min-h-40">
      <EmptyHeader>
        {icon && <EmptyMedia variant="icon">{icon}</EmptyMedia>}
        <EmptyTitle>
          <h2>{title}</h2>
        </EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export function PageNotFound({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action: ReactNode;
}) {
  return (
    <Empty className="min-h-80">
      <EmptyHeader>
        <EmptyTitle>
          <h1>{title}</h1>
        </EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      <EmptyContent>{action}</EmptyContent>
    </Empty>
  );
}

export function PageLoadError({ title }: { title: string }) {
  const router = useRouter();
  return (
    <Empty role="alert" className="min-h-80">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <WifiOffIcon />
        </EmptyMedia>
        <EmptyTitle>
          <h1>{title}</h1>
        </EmptyTitle>
        <EmptyDescription>{m.check_connection()}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="primary" onClick={() => void router.invalidate()}>
          {m.reload()}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
