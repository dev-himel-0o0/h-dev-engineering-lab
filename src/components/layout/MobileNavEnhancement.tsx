import { PRIMARY_NAVIGATION } from "@/lib/navigation";

/**
 * Renders the native mobile disclosure as a Server Component so navigation
 * remains functional without JavaScript. T029 owns the progressive client
 * enhancement for Escape, focus return, close-on-navigation, and active state.
 */
export function MobileNavEnhancement() {
  return (
    <details className="lg:hidden">
      <summary className="cursor-pointer py-3 text-sm font-medium text-ink marker:text-ink">
        Menu
      </summary>
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 top-[var(--header-offset)] max-h-[calc(100dvh_-_var(--header-offset))] overflow-y-auto border-b border-rule bg-paper"
      >
        <ul className="mx-auto flex w-full max-w-container flex-col px-[var(--space-gutter)] py-2">
          {PRIMARY_NAVIGATION.map((item) => (
            <li key={item.href} className="border-b border-rule last:border-b-0">
              <a
                href={item.href}
                className="flex min-h-11 items-center py-2 text-base text-ink underline-offset-4 hover:underline"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
