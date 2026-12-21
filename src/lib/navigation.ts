import type { NavigationItem, SectionId } from "@/content/schema";

export const SECTION_IDS = {
  about: "about",
  experience: "experience",
  skills: "skills",
  projects: "projects",
  engineeringLab: "engineering-lab",
  stories: "stories",
  videoResume: "video-resume",
  contact: "contact",
} as const satisfies Readonly<Record<string, SectionId>>;

export const PRIMARY_NAVIGATION = [
  { label: "Home", href: "/", scope: "primary" },
  { label: "About", href: `#${SECTION_IDS.about}`, scope: "primary" },
  { label: "Experience", href: `#${SECTION_IDS.experience}`, scope: "primary" },
  { label: "Skills", href: `#${SECTION_IDS.skills}`, scope: "primary" },
  { label: "Projects", href: `#${SECTION_IDS.projects}`, scope: "primary" },
  { label: "Engineering Lab", href: `#${SECTION_IDS.engineeringLab}`, scope: "primary" },
  { label: "Stories", href: `#${SECTION_IDS.stories}`, scope: "primary" },
  { label: "Contact", href: `#${SECTION_IDS.contact}`, scope: "primary" },
] as const satisfies readonly NavigationItem[];

export const VIDEO_RESUME_IN_PAGE_NAV_ITEM = {
  label: "Video résumé",
  href: `#${SECTION_IDS.videoResume}`,
  scope: "in-page",
} as const satisfies NavigationItem;
