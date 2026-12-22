import { PRIMARY_NAVIGATION } from "@/lib/navigation";

import { MobileNavEnhancement } from "./MobileNavEnhancement";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 flex min-h-[var(--header-offset)] items-center border-b border-rule bg-paper">
      <div className="mx-auto flex w-full max-w-container items-center justify-between gap-6 px-[var(--space-gutter)]">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native anchors preserve static-export navigation. */}
        <a
          href="/"
          aria-label="h.dev Engineering Lab — home"
          className="inline-flex min-h-11 items-center font-serif text-xl font-semibold tracking-tight text-ink underline-offset-4 hover:underline"
        >
          h.dev
        </a>

        <nav aria-label="Primary navigation" className="hidden lg:block">
          <ul className="flex items-center gap-x-5">
            {PRIMARY_NAVIGATION.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-medium text-ink underline-offset-4 hover:underline"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <MobileNavEnhancement />
      </div>
    </header>
  );
}
