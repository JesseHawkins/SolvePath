import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { APP_NAME, SOURCE_URL } from "@solvepath/config";
import { NAV } from "./nav";
import { Notice } from "./Notice";
import { Wallpaper } from "./Wallpaper";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${
    isActive
      ? "bg-raised text-text shadow-[inset_3px_0_0_var(--sp-accent)]"
      : "text-muted hover:bg-raised hover:text-text"
  }`;

export function NavIcon({ d }: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={d} />
    </svg>
  );
}

function Logo() {
  return (
    <NavLink
      to="/"
      className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight"
    >
      <svg aria-hidden="true" viewBox="0 0 18 18" className="size-6">
        <rect x="1" y="1" width="7" height="7" rx="2" className="fill-accent" />
        <rect x="10" y="1" width="7" height="7" rx="2" className="fill-text" fillOpacity={0.85} />
        <rect x="1" y="10" width="7" height="7" rx="2" className="fill-text" fillOpacity={0.85} />
        <rect x="10" y="10" width="7" height="7" rx="2" className="fill-text" fillOpacity={0.35} />
      </svg>
      {APP_NAME}
    </NavLink>
  );
}

function NavLinks() {
  const { t } = useTranslation();
  return (
    <>
      {NAV.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          end={"end" in item}
          className={(state) =>
            `${navLinkClass(state)} ${state.isActive ? "[&_svg]:text-accent" : ""}`
          }
        >
          <NavIcon d={item.icon} />
          {t(`nav.${item.key}`)}
        </NavLink>
      ))}
    </>
  );
}

export function Layout() {
  const { t } = useTranslation();
  // Below the rail's width the links hide behind a Menu button, so the page gets the screen.
  // The menu belongs to the page it was opened on, so going anywhere closes it.
  const location = useLocation();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menu = openOn === location.key;
  return (
    <div className="min-h-dvh lg:flex">
      <Wallpaper />
      <Notice />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        {t("common.skipToContent")}
      </a>

      {/* A computer: a rail down the left side that stays put. */}
      <aside className="hidden border-r border-line/40 bg-bg/55 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:gap-7 lg:px-3.5 lg:py-6">
        <div className="px-2.5">
          <Logo />
        </div>
        <nav aria-label={t("nav.label")} className="flex flex-col gap-1">
          <NavLinks />
        </nav>
      </aside>

      {/* A phone or tablet: a bar on top, with the menu behind a button. */}
      <header className="z-40 border-b border-line/40 bg-bg/90 backdrop-blur md:sticky md:top-0 short:static lg:hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
          <Logo />
          <button
            type="button"
            aria-expanded={menu}
            aria-controls="site-menu"
            onClick={() => setOpenOn(menu ? null : location.key)}
            className="sp-btn px-3"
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
          <nav
            id="site-menu"
            aria-label={t("nav.label")}
            hidden={!menu}
            className={`w-full grid-cols-2 gap-1 pb-2 sm:grid-cols-3 md:grid-cols-5 ${menu ? "grid" : "hidden"}`}
          >
            <NavLinks />
          </nav>
        </div>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 outline-none max-md:py-3 md:px-8 lg:px-10 lg:py-8"
        >
          <Outlet />
        </main>
        <footer className="px-4 py-6 text-center text-sm text-muted">
          <p>
            {t("footer.promise")}{" "}
            <a href={SOURCE_URL} className="underline underline-offset-4" rel="noopener noreferrer">
              {t("footer.source")}
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
