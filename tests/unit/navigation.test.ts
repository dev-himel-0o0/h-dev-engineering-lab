import { describe, expect, it } from "vitest";
import { NavigationItemSchema, SectionIdSchema } from "@/content/schema";
import { PRIMARY_NAVIGATION, SECTION_IDS, VIDEO_RESUME_IN_PAGE_NAV_ITEM } from "@/lib/navigation";

const EXPECTED_SECTION_ID_VALUES = [
  "about",
  "experience",
  "skills",
  "projects",
  "engineering-lab",
  "stories",
  "video-resume",
  "contact",
] as const;

const EXPECTED_PRIMARY_NAVIGATION = [
  { label: "Home", href: "/", scope: "primary" },
  { label: "About", href: "#about", scope: "primary" },
  { label: "Experience", href: "#experience", scope: "primary" },
  { label: "Skills", href: "#skills", scope: "primary" },
  { label: "Projects", href: "#projects", scope: "primary" },
  { label: "Engineering Lab", href: "#engineering-lab", scope: "primary" },
  { label: "Stories", href: "#stories", scope: "primary" },
  { label: "Contact", href: "#contact", scope: "primary" },
] as const;

describe("SECTION_IDS", () => {
  it("contains every stable section ID exactly once", () => {
    const sectionIdValues = Object.values(SECTION_IDS);

    expect(sectionIdValues).toHaveLength(EXPECTED_SECTION_ID_VALUES.length);
    expect([...sectionIdValues].sort()).toEqual([...EXPECTED_SECTION_ID_VALUES].sort());
    expect(new Set(sectionIdValues).size).toBe(sectionIdValues.length);
  });

  it("exports only SectionIdSchema values", () => {
    for (const sectionId of Object.values(SECTION_IDS)) {
      expect(SectionIdSchema.safeParse(sectionId).success).toBe(true);
    }
    expect([...SectionIdSchema.options].sort()).toEqual([...EXPECTED_SECTION_ID_VALUES].sort());
  });
});

describe("PRIMARY_NAVIGATION", () => {
  it("contains exactly the approved items in order", () => {
    expect(PRIMARY_NAVIGATION).toEqual(EXPECTED_PRIMARY_NAVIGATION);
    expect(PRIMARY_NAVIGATION).toHaveLength(8);
  });

  it("uses primary scope, starts with Home, and targets only exported anchors", () => {
    expect(PRIMARY_NAVIGATION[0]).toEqual({ label: "Home", href: "/", scope: "primary" });
    expect(PRIMARY_NAVIGATION.every((item) => item.scope === "primary")).toBe(true);

    const exportedSectionIds = new Set<string>(Object.values(SECTION_IDS));
    for (const item of PRIMARY_NAVIGATION.slice(1)) {
      expect(item.href.startsWith("#")).toBe(true);
      expect(exportedSectionIds.has(item.href.slice(1))).toBe(true);
    }
  });
});

describe("VIDEO_RESUME_IN_PAGE_NAV_ITEM", () => {
  it("has the exact label, href, and in-page scope", () => {
    expect(VIDEO_RESUME_IN_PAGE_NAV_ITEM).toEqual({
      label: "Video résumé",
      href: "#video-resume",
      scope: "in-page",
    });
  });

  it("is excluded from primary navigation", () => {
    const primaryHrefs: readonly string[] = PRIMARY_NAVIGATION.map((item) => item.href);
    const primaryLabels: readonly string[] = PRIMARY_NAVIGATION.map((item) => item.label);

    expect(primaryHrefs).not.toContain(VIDEO_RESUME_IN_PAGE_NAV_ITEM.href);
    expect(primaryLabels).not.toContain(VIDEO_RESUME_IN_PAGE_NAV_ITEM.label);
  });
});

describe("site configuration navigation composition", () => {
  it("combines primary and in-page items in the intended order", () => {
    const siteNavigation = [...PRIMARY_NAVIGATION, VIDEO_RESUME_IN_PAGE_NAV_ITEM];

    expect(siteNavigation).toEqual([
      ...EXPECTED_PRIMARY_NAVIGATION,
      { label: "Video résumé", href: "#video-resume", scope: "in-page" },
    ]);
    expect(siteNavigation).toHaveLength(9);
    expect(siteNavigation.map((item) => item.scope)).toEqual([
      "primary",
      "primary",
      "primary",
      "primary",
      "primary",
      "primary",
      "primary",
      "primary",
      "in-page",
    ]);
  });

  it("has unique hrefs across the combined navigation", () => {
    const siteNavigation = [...PRIMARY_NAVIGATION, VIDEO_RESUME_IN_PAGE_NAV_ITEM];
    const hrefs = siteNavigation.map((item) => item.href);

    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("is compatible with NavigationItemSchema", () => {
    const siteNavigation = [...PRIMARY_NAVIGATION, VIDEO_RESUME_IN_PAGE_NAV_ITEM];

    for (const item of siteNavigation) {
      const result = NavigationItemSchema.safeParse(item);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(item);
      }
    }
  });
});
