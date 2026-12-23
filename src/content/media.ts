import type { MediaAsset } from "@/content/schema";

/**
 * Initial media manifest. No genuine owner-approved media assets are registered
 * yet; future tasks add assets only when each asset is approved and available.
 */
const mediaManifest: MediaAsset[] = [];

export default mediaManifest;
