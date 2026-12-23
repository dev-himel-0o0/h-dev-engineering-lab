export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-labelledby="not-found-heading"
      className="mx-auto w-full max-w-container px-[var(--space-gutter)] py-[var(--space-section)] font-sans text-ink"
    >
      <div className="max-w-measure border-t border-rule pt-8 sm:pt-10">
        <p className="font-mono text-xs font-medium tracking-[0.16em] text-muted uppercase">
          Error 404
        </p>
        <h1
          id="not-found-heading"
          className="mt-4 max-w-measure font-serif text-4xl leading-[1.05] tracking-tight text-balance text-ink sm:text-5xl"
        >
          Page not found
        </h1>
        <p className="mt-5 max-w-measure text-base leading-relaxed text-muted sm:text-lg">
          The address may be mistyped, or the page may have moved. Return to the home page to
          continue through the portfolio.
        </p>
        <div className="mt-8">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native anchors preserve static-export navigation. */}
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] border border-ink bg-ink px-5 text-sm font-medium text-paper hover:bg-paper hover:text-ink"
          >
            Return to the home page
          </a>
        </div>
      </div>
    </main>
  );
}
