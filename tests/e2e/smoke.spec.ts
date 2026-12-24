import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const NOT_FOUND_PATH = "/t023-missing-route/";
const MOBILE_VIEWPORT = { width: 375, height: 812 };
const WCAG_22_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const ROUTES = [
  { name: "home page", path: "/", expectedStatus: 200 },
  { name: "not-found page", path: NOT_FOUND_PATH, expectedStatus: 404 },
] as const;

interface ActiveFocusSnapshot {
  readonly tagName: string;
  readonly text: string;
  readonly href: string | null;
  readonly matchesFocusVisible: boolean;
  readonly outlineColor: string;
  readonly outlineStyle: string;
  readonly outlineWidth: number;
  readonly fullyInViewport: boolean;
  readonly unobscured: boolean;
  readonly inHeader: boolean;
  readonly inFooter: boolean;
}

async function readActiveFocus(page: Page): Promise<ActiveFocusSnapshot | null> {
  return page.evaluate(() => {
    const activeElement = document.activeElement;

    if (!(activeElement instanceof HTMLElement)) {
      return null;
    }

    const style = window.getComputedStyle(activeElement);
    const rect = activeElement.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const topElement = document.elementFromPoint(centerX, centerY);
    const fullyInViewport =
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth;

    return {
      tagName: activeElement.tagName.toLowerCase(),
      text: (activeElement.textContent ?? "").trim().replace(/\s+/g, " "),
      href: activeElement.getAttribute("href"),
      matchesFocusVisible: activeElement.matches(":focus-visible"),
      outlineColor: style.outlineColor,
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      fullyInViewport,
      unobscured:
        topElement !== null && (activeElement === topElement || activeElement.contains(topElement)),
      inHeader: activeElement.closest("header") !== null,
      inFooter: activeElement.closest("footer") !== null,
    };
  });
}

async function expectVisibleKeyboardFocus(
  page: Page,
  description: string,
): Promise<ActiveFocusSnapshot> {
  const focus = await readActiveFocus(page);

  expect(focus, `${description}: expected an active HTML element`).not.toBeNull();
  if (focus === null) {
    throw new Error(`${description}: expected an active HTML element`);
  }

  expect(focus.tagName, `${description}: focus should not be on the body`).not.toBe("body");
  expect(focus.matchesFocusVisible, `${description}: :focus-visible should match`).toBe(true);
  expect(focus.outlineStyle, `${description}: focus outline should be rendered`).not.toBe("none");
  expect(
    focus.outlineWidth,
    `${description}: focus outline should have visible width`,
  ).toBeGreaterThan(0);
  expect(focus.outlineColor, `${description}: focus outline should not be transparent`).not.toMatch(
    /^(transparent|rgba\(0, 0, 0, 0\))$/,
  );
  expect(
    focus.fullyInViewport,
    `${description}: focused ${focus.tagName} "${focus.text}" should be fully visible in the viewport`,
  ).toBe(true);
  expect(
    focus.unobscured,
    `${description}: focused ${focus.tagName} "${focus.text}" should not be covered by another element`,
  ).toBe(true);

  return focus;
}

function formatAxeViolations(
  violations: ReadonlyArray<{
    readonly id: string;
    readonly impact?: string | null;
    readonly help: string;
    readonly nodes: ReadonlyArray<{ readonly target: unknown }>;
  }>,
): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} [${violation.impact ?? "unknown"}]: ${violation.help} (${violation.nodes
          .map((node) => JSON.stringify(node.target))
          .join(", ")})`,
    )
    .join("\n");
}

async function expectNoAxeViolations(page: Page, description: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();

  expect(
    results.passes.length,
    `${description}: axe should execute at least one WCAG 2.2 AA rule`,
  ).toBeGreaterThan(0);
  expect(
    results.violations,
    `${description}: WCAG 2.2 AA axe violations:\n${formatAxeViolations(results.violations)}`,
  ).toEqual([]);
}

test.describe("skip link", () => {
  for (const route of ROUTES) {
    test(`activates ${route.name} main content with visible keyboard focus`, async ({ page }) => {
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(route.expectedStatus);
      await expect(page.locator("main")).toBeVisible();

      await page.keyboard.press("Tab");
      const skipLink = page.getByRole("link", { name: "Skip to main content" });
      await expect(skipLink).toBeFocused();
      await expect(skipLink).toHaveAttribute("href", "#main-content");

      const skipFocus = await expectVisibleKeyboardFocus(page, `${route.name} skip link`);
      expect(skipFocus.tagName).toBe("a");
      expect(skipFocus.href).toBe("#main-content");

      await page.keyboard.press("Enter");
      const main = page.locator("main#main-content");
      await expect(main).toBeFocused();
      await expect(page).toHaveURL(/#main-content$/);

      const mainFocus = await expectVisibleKeyboardFocus(page, `${route.name} main landmark`);
      expect(mainFocus.tagName).toBe("main");
    });
  }
});

test("not-found route renders inside the shared application shell without duplicated landmarks", async ({
  page,
}) => {
  const response = await page.goto(NOT_FOUND_PATH);
  expect(response?.status()).toBe(404);

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("header")).toHaveCount(1);
  await expect(page.locator("footer")).toHaveCount(1);
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);

  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toHaveCount(1);
  await expect(skipLink).toHaveAttribute("href", "#main-content");

  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("#main-content")).toHaveCount(1);
  const main = page.getByRole("main", { name: "Page not found" });
  await expect(main).toHaveCount(1);
  await expect(main).toHaveAttribute("id", "main-content");
  await expect(main).toHaveAttribute("tabindex", "-1");
  await expect(main).toHaveAttribute("aria-labelledby", "not-found-heading");

  const heading = page.getByRole("heading", { level: 1, name: "Page not found" });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveAttribute("id", "not-found-heading");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("Error 404")).toBeVisible();

  const homeLink = main.getByRole("link", { name: "Return to the home page" });
  await expect(homeLink).toBeVisible();
  await expect(homeLink).toHaveAttribute("href", "/");
});

test.describe("mobile navigation disclosure", () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test("operates as a native disclosure with pointer and keyboard activation", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();

    await expect(page.locator("header > div > nav")).toBeHidden();
    const disclosure = page.locator("header details");
    const summary = disclosure.locator("summary");
    const mobileNavigation = disclosure.locator("nav");

    await expect(disclosure).toBeVisible();
    await expect(summary).toBeVisible();
    await expect(summary).toHaveText("Menu");
    await expect(disclosure).not.toHaveAttribute("open", "");
    await expect(mobileNavigation).toBeHidden();

    await summary.click();
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(mobileNavigation).toBeVisible();
    await expect(mobileNavigation.getByRole("link", { name: "Home" })).toBeVisible();
    await expect(mobileNavigation.getByRole("link", { name: "Contact" })).toBeVisible();

    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(disclosure).not.toHaveAttribute("open", "");
    await expect(mobileNavigation).toBeHidden();

    await page.keyboard.press("Space");
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(mobileNavigation).toBeVisible();
  });

  test("keeps keyboard focus visible and unobscured while expanded", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();

    const disclosure = page.locator("header details");
    const summary = disclosure.locator("summary");
    await expect(disclosure).not.toHaveAttribute("open", "");

    await page.keyboard.press("Tab");
    const skipFocus = await expectVisibleKeyboardFocus(page, "skip link before opening menu");
    expect(skipFocus.tagName).toBe("a");
    expect(skipFocus.href).toBe("#main-content");

    await page.keyboard.press("Tab");
    const headerHomeFocus = await expectVisibleKeyboardFocus(
      page,
      "header home link before opening menu",
    );
    expect(headerHomeFocus.tagName).toBe("a");
    expect(headerHomeFocus.href).toBe("/");

    await page.keyboard.press("Tab");
    await expect(summary).toBeFocused();
    await expectVisibleKeyboardFocus(page, "mobile menu summary before opening menu");

    await page.keyboard.press("Enter");
    await expect(disclosure).toHaveAttribute("open", "");

    const focusableCount = await page.evaluate(() => {
      const candidates = document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), summary, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );

      return Array.from(candidates).filter((element) => {
        if (element.closest("nextjs-portal")) {
          return false;
        }

        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();

        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.width > 0 &&
          rect.height > 0
        );
      }).length;
    });

    const alreadyCheckedStops = 3;
    const remainingStops = focusableCount - alreadyCheckedStops;
    expect(remainingStops).toBeGreaterThan(0);

    let sawFooterFocus = false;

    for (let index = 0; index < remainingStops; index += 1) {
      await page.keyboard.press("Tab");
      const focus = await expectVisibleKeyboardFocus(
        page,
        `expanded mobile disclosure tab stop ${index + alreadyCheckedStops + 1}`,
      );

      if (focus.inHeader) {
        await expect(disclosure).toHaveAttribute("open", "");
      }
      if (focus.inFooter) {
        sawFooterFocus = true;
      }
    }

    expect(
      sawFooterFocus,
      "keyboard traversal should leave the header and reach footer links",
    ).toBe(true);
  });
});

test.describe("accessibility @axe", () => {
  test("home shell has no WCAG 2.2 AA axe violations", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.locator("main")).toBeVisible();

    await expectNoAxeViolations(page, "home shell");
  });

  test("not-found page has no WCAG 2.2 AA axe violations", async ({ page }) => {
    const response = await page.goto(NOT_FOUND_PATH);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();

    await expectNoAxeViolations(page, "not-found page");
  });
});

test.describe("mobile navigation accessibility @axe", () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test("expanded mobile disclosure has no WCAG 2.2 AA axe violations", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    const disclosure = page.locator("header details");
    await disclosure.locator("summary").click();
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(disclosure.locator("nav")).toBeVisible();

    await expectNoAxeViolations(page, "expanded mobile disclosure");
  });
});
