export default function HomePage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-container px-6 py-16 font-sans text-ink"
    >
      <h1 className="font-serif text-4xl leading-tight tracking-tight">h.dev Engineering Lab</h1>
      <p className="mt-4 max-w-measure text-muted">
        Phase 1 scaffold shell. Portfolio content and interface implementation follow in approved
        tasks.
      </p>
    </main>
  );
}
