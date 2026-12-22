import type { ReactNode } from "react";

import { HttpsUrlSchema } from "@/content/schema";
import type { HttpsUrl } from "@/content/schema";

export interface ExternalLinkProps {
  href: HttpsUrl;
  children: ReactNode;
}

export function ExternalLink({ href, children }: ExternalLinkProps) {
  const parsedHref = HttpsUrlSchema.safeParse(href);

  if (!parsedHref.success) {
    throw new Error("ExternalLink requires a valid HTTPS URL.");
  }

  return (
    <a
      href={parsedHref.data}
      className="text-ink underline decoration-1 underline-offset-4 [overflow-wrap:anywhere] hover:decoration-2"
    >
      {children}
    </a>
  );
}
