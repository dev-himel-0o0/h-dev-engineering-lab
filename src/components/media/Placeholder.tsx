import { NonEmptyTextSchema } from "@/content/schema";

export interface PlaceholderProps {
  readonly label: string;
  readonly className?: string;
}

/**
 * Explicit, text-first placeholder for unresolved media. It intentionally
 * renders no image, link, URL, or invented reason prose: only the supplied
 * label and a visible placeholder marker. Server Component compatible.
 */
export function Placeholder({ label, className }: PlaceholderProps) {
  const parsedLabel = NonEmptyTextSchema.safeParse(label);
  if (!parsedLabel.success) {
    throw new Error("Placeholder requires a non-empty label.");
  }

  const containerClassName = [
    "flex min-h-32 w-full min-w-0 max-w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-[var(--radius-sm)] border border-dashed border-rule bg-paper px-4 py-6 text-center text-ink",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div role="note" className={containerClassName}>
      <span className="font-mono text-[0.6875rem] font-medium tracking-[0.16em] text-muted uppercase">
        Placeholder
      </span>
      <span className="min-w-0 max-w-full text-sm font-medium leading-relaxed text-ink [overflow-wrap:anywhere]">
        {parsedLabel.data}
      </span>
    </div>
  );
}
