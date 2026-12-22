export interface TagListProps {
  items: readonly string[];
  label?: string;
}

export function TagList({ items, label }: TagListProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ul role="list" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <li
          key={`${index}-${item}`}
          className="min-w-0 max-w-full rounded-[var(--radius-sm)] border border-rule px-2.5 py-1 font-mono text-xs leading-5 text-ink [overflow-wrap:anywhere]"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
