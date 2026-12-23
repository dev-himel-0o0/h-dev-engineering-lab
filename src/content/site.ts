import { HttpsUrlSchema } from "@/content/schema";
import type { SiteConfig } from "@/content/schema";
import { PRIMARY_NAVIGATION, VIDEO_RESUME_IN_PAGE_NAV_ITEM } from "@/lib/navigation";

const SITE_URL_ENV_NAME = "SITE_URL";

function readCanonicalSiteUrl(): string {
  const value = process.env[SITE_URL_ENV_NAME];

  if (value === undefined || value.trim().length === 0) {
    throw new Error(
      `The ${SITE_URL_ENV_NAME} environment variable is required to configure the canonical site URL. Set it to the approved HTTPS URL before loading site content.`,
    );
  }

  const parsed = HttpsUrlSchema.safeParse(value);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(
      `The ${SITE_URL_ENV_NAME} environment variable must be a valid HTTPS URL. ${detail}`,
    );
  }

  return parsed.data;
}

const siteConfig: SiteConfig = {
  canonicalUrl: readCanonicalSiteUrl(),
  title: "h.dev Engineering Lab",
  description:
    "Specification-driven engineering. Agent-assisted implementation. Human-controlled delivery.",
  locale: "en",
  socialLinks: [
    {
      platform: "github",
      label: "GitHub",
      url: "https://github.com/dev-himel-0o0",
    },
  ],
  navigation: [...PRIMARY_NAVIGATION, VIDEO_RESUME_IN_PAGE_NAV_ITEM],
  copyright: "© 2026 h.dev Engineering Lab",
};

export default siteConfig;
