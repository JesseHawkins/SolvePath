import type { Page } from "@playwright/test";

/** On a phone the site links and theme are behind the Menu button: open it if it's there. */
export async function openMenu(page: Page) {
  const menu = page.getByRole("button", { name: "Menu" });
  if ((await menu.isVisible()) && (await menu.getAttribute("aria-expanded")) === "false") {
    await menu.click();
  }
}
