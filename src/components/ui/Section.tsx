import type { ReactNode } from "react";

export interface SectionProps {
  id: string;
  heading: string;
  eyebrow?: string;
  description?: string;
  children?: ReactNode;
}

/**
 * Renders a page-level section beneath the page h1. Primary portfolio sections
 * should pass stable IDs from SECTION_IDS; the heading ID is derived from the
 * section ID so the aria-labelledby association is deterministic and unique.
 */
export function Section({ id, heading, eyebrow, description, children }: SectionProps) {
  const headingId = `${id}-heading`;

  return (
    <section id={id} aria-labelledby={headingId} className="py-[var(--space-section)]">
      <div className="mx-auto w-full max-w-container px-[var(--space-gutter)]">
        <header className="max-w-measure">
          {eyebrow ? (
            <p className="mb-2 font-mono text-xs font-medium tracking-[0.16em] text-muted uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h2
            id={headingId}
            className="font-serif text-3xl leading-tight tracking-tight text-ink sm:text-4xl"
          >
            {heading}
          </h2>
          {description ? (
            <p className="mt-4 text-base leading-relaxed text-muted">{description}</p>
          ) : null}
        </header>
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </section>
  );
}
