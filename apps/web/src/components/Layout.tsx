import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { APP_NAME, SOURCE_URL } from "@solvepath/config";
import { ThemePicker } from "./ThemePicker";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-lg px-3 font-medium ${
    isActive ? "bg-raised text-text" : "text-muted hover:text-text"
  }`;

export function Layout() {
  const { t } = useTranslation();
  // On a phone the links and theme hide behind a Menu button, so the page gets the screen.
  // The menu belongs to the page it was opened on, so going anywhere closes it.
  const location = useLocation();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menu = openOn === location.key;
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        {t("common.skipToContent")}
      </a>
      {/* Sticky on a computer. On a phone (or a phone on its side) it scrolls away. */}
      <header className="z-40 border-b border-border bg-bg/90 backdrop-blur md:sticky md:top-0 short:static">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
          <NavLink to="/" className="text-xl font-bold tracking-tight">
            {APP_NAME}
          </NavLink>
          <button
            type="button"
            aria-expanded={menu}
            aria-controls="site-menu"
            onClick={() => setOpenOn(menu ? null : location.key)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 font-medium md:hidden"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor">
              {menu ? (
                <path d="M5.3 4.2 10 8.9l4.7-4.7 1.1 1.1-4.7 4.7 4.7 4.7-1.1 1.1-4.7-4.7-4.7 4.7-1.1-1.1 4.7-4.7-4.7-4.7z" />
              ) : (
                <path d="M3 5h14v1.6H3zm0 4.2h14v1.6H3zm0 4.2h14V15H3z" />
              )}
            </svg>
            {t("nav.menu")}
          </button>
          <div
            id="site-menu"
            className={`flex flex-wrap items-center justify-between gap-3 max-md:w-full max-md:pb-2 md:contents ${
              menu ? "" : "max-md:hidden"
            }`}
          >
            <nav aria-label={t("nav.label")} className="flex flex-wrap gap-1">
              <NavLink to="/" end className={navLinkClass}>
                {t("nav.home")}
              </NavLink>
              <NavLink to="/cube" className={navLinkClass}>
                {t("nav.cube")}
              </NavLink>
              <NavLink to="/solve" className={navLinkClass}>
                {t("nav.solve")}
              </NavLink>
              <NavLink to="/learn" className={navLinkClass}>
                {t("nav.learn")}
              </NavLink>
              <NavLink to="/timer" className={navLinkClass}>
                {t("nav.timer")}
              </NavLink>
              <NavLink to="/patterns" className={navLinkClass}>
                {t("nav.patterns")}
              </NavLink>
              <NavLink to="/practice" className={navLinkClass}>
                {t("nav.practice")}
              </NavLink>
              <NavLink to="/scan" className={navLinkClass}>
                {t("nav.scan")}
              </NavLink>
              <NavLink to="/guide" className={navLinkClass}>
                {t("nav.guide")}
              </NavLink>
            </nav>
            <ThemePicker />
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 outline-none max-md:py-3"
      >
        <Outlet />
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-sm text-muted">
        <p>
          {t("footer.promise")}{" "}
          <a href={SOURCE_URL} className="underline underline-offset-4" rel="noopener noreferrer">
            {t("footer.source")}
          </a>
        </p>
      </footer>
    </div>
  );
}
