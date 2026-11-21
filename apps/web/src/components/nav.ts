/** The menu, in order. Each icon is a small line drawing (20 by 20). */
export const NAV = [
  { to: "/", key: "home", end: true, icon: "M3 9.5 10 3.5l7 6V17H12.5v-4.5h-5V17H3z" },
  {
    to: "/solve",
    key: "solve",
    icon: "M10 2.5 16.5 6v8L10 17.5 3.5 14V6zM3.5 6 10 9.5 16.5 6M10 9.5v8",
  },
  {
    to: "/learn",
    key: "learn",
    icon: "M3 4.5h5.5A1.5 1.5 0 0 1 10 6v11a1.5 1.5 0 0 0-1.5-1.5H3zM17 4.5h-5.5A1.5 1.5 0 0 0 10 6v11a1.5 1.5 0 0 1 1.5-1.5H17z",
  },
  {
    to: "/timer",
    key: "timer",
    icon: "M10 18a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM10 8v3.5l2.5 1.5M8 2h4",
  },
  { to: "/cube", key: "cube", icon: "M3 3h14v14H3zM7.7 3v14M12.3 3v14M3 7.7h14M3 12.3h14" },
  { to: "/patterns", key: "patterns", icon: "M3 3h6v6H3zM11 11h6v6h-6zM11 3h6v6h-6" },
  {
    to: "/practice",
    key: "practice",
    icon: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 13.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM10 10h.01",
  },
  {
    to: "/scan",
    key: "scan",
    icon: "M2.5 6.5v-3h3M14.5 3.5h3v3M17.5 13.5v3h-3M5.5 16.5h-3v-3M6 6h8v8H6z",
  },
  {
    to: "/guide",
    key: "guide",
    icon: "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM7.8 7.6a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 2-2.2 3.2M10 14.2h.01",
  },
  {
    to: "/colors",
    key: "colors",
    icon: "M10 17.5a7.5 7.5 0 1 1 7.5-7.5c0 1.7-1.3 2.5-2.6 2.5H13a1.8 1.8 0 0 0-1.3 3.1c.4.5.2 1.9-1.7 1.9zM6.5 9.5h.01M8.5 6.2h.01M12 6.2h.01M14 9h.01",
  },
] as const;

export type NavKey = (typeof NAV)[number]["key"];

/** A menu item's icon path, by its key. */
export const navIcon = (key: NavKey): string => NAV.find((n) => n.key === key)!.icon;
