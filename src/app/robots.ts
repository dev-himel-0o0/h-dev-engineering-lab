import type { MetadataRoute } from "next";

import siteConfig from "@/content/site";
import { createRobotsMetadata } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return createRobotsMetadata(siteConfig);
}
