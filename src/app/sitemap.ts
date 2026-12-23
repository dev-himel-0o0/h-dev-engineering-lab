import type { MetadataRoute } from "next";

import mediaManifest from "@/content/media";
import siteConfig from "@/content/site";
import type { ContentModuleInput } from "@/lib/content-validation";
import { parseContentValidationMode } from "@/lib/content-validation";
import { createValidatedSitemap } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const mode = parseContentValidationMode(process.env.CONTENT_VALIDATION_MODE);

  // These are the currently authored top-level content modules. Tasks that
  // author the remaining modules and project/story collections add their
  // validated inputs here; production-release fails closed until they exist.
  const contentModules: readonly ContentModuleInput[] = [
    { kind: "site", source: "src/content/site.ts", value: siteConfig },
    { kind: "media", source: "src/content/media.ts", value: mediaManifest },
  ];

  return createValidatedSitemap(contentModules, mode);
}
