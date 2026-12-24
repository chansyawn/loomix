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

type MessageProps = { title: string; description?: string; action?: ReactNode; icon?: ReactNode };

function PageMessage({
  title,
  description,
  action,
  icon,
  heading: Heading,
  alert,
}: MessageProps & { heading: "h1" | "h2"; alert?: boolean }) {
  return (
    <Empty
      className={Heading === "h1" ? "min-h-80" : "min-h-40"}
      role={alert ? "alert" : undefined}
    >
      <EmptyHeader>
        {icon && <EmptyMedia variant="icon">{icon}</EmptyMedia>}
        <EmptyTitle>
          <Heading>{title}</Heading>
        </EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export function PageEmpty(props: MessageProps) {
  return <PageMessage heading="h2" {...props} />;
}

export function PickerEmpty({ message, onClear }: { message: string; onClear: () => void }) {
  return (
    <Empty>
      <EmptyDescription>{message}</EmptyDescription>
      <EmptyContent>
        <Button onClick={onClear}>{m.clear_search_filters()}</Button>
      </EmptyContent>
    </Empty>
  );
}

export function PageNotFound(props: { title: string; description?: string; action: ReactNode }) {
  return <PageMessage heading="h1" {...props} />;
}

export function PageLoadError({ title }: { title: string }) {
  const router = useRouter();
  return <LoadError title={title} heading="h1" retry={() => void router.invalidate()} />;
}

export function LoadError({
  title,
  heading,
  retry,
}: {
  title: string;
  heading: "h1" | "h2";
  retry: () => void;
}) {
  return (
    <PageMessage
      heading={heading}
      alert
      title={title}
      icon={<WifiOffIcon />}
      description={m.check_connection()}
      action={
        <Button variant="primary" onClick={retry}>
          {m.reload()}
        </Button>
      }
    />
  );
}
