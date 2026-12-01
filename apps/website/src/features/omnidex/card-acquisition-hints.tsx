export function CardAcquisitionHints({ hints }: { hints: readonly string[] | null }) {
  if (!hints?.length) return null;
  return (
    <div className="grid min-w-0 gap-1 text-sm/6 wrap-anywhere">
      <p className="text-muted-foreground">卡片获取方式</p>
      <p className="whitespace-pre-line">{hints.join("\n")}</p>
    </div>
  );
}
