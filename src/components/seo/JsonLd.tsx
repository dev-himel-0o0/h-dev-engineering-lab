import type { JsonLdData } from "@/lib/seo";
import { serializeJsonLd } from "@/lib/seo";

export interface JsonLdProps {
  readonly data: JsonLdData;
}

/**
 * Server-compatible native JSON-LD script element. All serialization and
 * escaping happens in serializeJsonLd so callers can pass plain typed data
 * without constructing HTML or scripting strings.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
