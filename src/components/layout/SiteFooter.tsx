import { PRIMARY_NAVIGATION, SECTION_IDS } from "@/lib/navigation";

const FOOTER_NAVIGATION_HREFS: ReadonlySet<string> = new Set([
  "/",
  `#${SECTION_IDS.projects}`,
  `#${SECTION_IDS.engineeringLab}`,
  `#${SECTION_IDS.contact}`,
]);

const FOOTER_NAVIGATION = PRIMARY_NAVIGATION.filter((item) =>
  FOOTER_NAVIGATION_HREFS.has(item.href),
);

const VERIFIED_SOCIAL_LINKS = [
  { label: "GitHub", href: "https://github.com/dev-himel-0o0" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/dev-himel" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-paper">
      <div className="mx-auto flex w-full max-w-container flex-col gap-8 px-[var(--space-gutter)] py-10 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native anchors preserve static-export navigation. */}
          <a
            href="/"
            className="inline-flex min-h-11 items-center font-serif text-lg font-semibold tracking-tight text-ink underline-offset-4 hover:underline"
          >
            h.dev Engineering Lab
          </a>
          <p className="text-sm text-muted">© 2026 Shahadat Himel.</p>
        </div>

        <div className="flex flex-col gap-6 sm:flex-row sm:gap-10">
          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-5">
              {FOOTER_NAVIGATION.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="inline-flex min-h-11 items-center text-sm text-ink underline-offset-4 hover:underline"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Social links">
            <ul className="flex flex-wrap gap-x-5">
              {VERIFIED_SOCIAL_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-sm text-ink underline-offset-4 hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
