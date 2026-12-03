export const cardCaptionClass = "flex min-w-0 flex-col items-center justify-center px-2";

export function CardCaption({ name, summary }: { name: string; summary?: string | null }) {
  return (
    <>
      <h2
        className="max-w-full shrink-0 truncate font-heading text-base/6 font-semibold"
        title={name}
      >
        {name}
      </h2>
      {summary?.trim() ? (
        <span
          className="max-w-full shrink-0 truncate text-xs/4 text-muted-foreground"
          title={summary}
        >
          {summary}
        </span>
      ) : null}
    </>
  );
}
