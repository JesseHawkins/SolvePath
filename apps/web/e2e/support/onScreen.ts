import { expect, type Locator, type Page } from "@playwright/test";

/** Checks that each element is fully on screen right now (not just somewhere on the page). */
export async function expectOnScreen(page: Page, ...elements: Locator[]) {
  const view = page.viewportSize()!;
  for (const element of elements) {
    const box = (await element.boundingBox())!;
    expect(box, String(element)).not.toBeNull();
    expect(box.y, String(element)).toBeGreaterThanOrEqual(-1);
    expect(box.y + box.height, String(element)).toBeLessThanOrEqual(view.height + 1);
  }
}

/** Scrolls the page to the very bottom. */
export async function scrollToBottom(page: Page) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(100);
}
