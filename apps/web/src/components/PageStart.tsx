import { APP_NAME } from "@solvepath/config";
import { useEffect } from "react";
import { useLocation } from "react-router";

/** False until the first page is up: that one leaves the focus where the browser put it. */
let opened = false;

/**
 * Put after a page: names the browser tab after the page's heading. After a page change it
 * also moves the focus to the heading, so a screen reader reads the new page.
 */
export function PageStart() {
  const { pathname } = useLocation();
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>("main h1");
    const words = heading?.cloneNode(true) as HTMLElement | undefined;
    words?.querySelectorAll(".sr-only").forEach((extra) => extra.remove());
    const name = words?.textContent.trim();
    document.title = name && pathname !== "/" ? `${name} | ${APP_NAME}` : APP_NAME;
    const first = !opened;
    opened = true;
    // A link to one part of a page (#...) moves the focus there itself.
    if (first || !heading || window.location.hash) return;
    heading.tabIndex = -1;
    heading.style.outline = "none";
    heading.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}
