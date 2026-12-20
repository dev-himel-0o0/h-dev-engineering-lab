export default function NotFoundPage() {
  return (
    <main className="mx-auto w-full max-w-container px-6 py-16 font-sans text-ink">
      <h1 className="font-serif text-4xl leading-tight tracking-tight">Page not found</h1>
      <p className="mt-4 max-w-measure text-muted">
        The requested page is not available in this static export.
      </p>
    </main>
  );
}
