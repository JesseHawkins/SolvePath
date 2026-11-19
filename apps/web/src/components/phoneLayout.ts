/**
 * Phone layouts: on a narrow screen (one column), the cube or camera stays at the top while
 * the rest scrolls under it, and the buttons for what you're doing now stay at the bottom.
 * So you always see the cube and its buttons together. Wide screens keep the side-by-side
 * layout, so these do nothing there.
 *
 * Tailwind reads class names straight from the source, so each one is written out in full.
 */

/** The cube (or camera) at the top of a one-column page (below the `md` width). */
export const STICKY_STAGE =
  "max-md:sticky max-md:top-0 max-md:z-30 max-md:-mx-4 max-md:bg-bg max-md:px-4 max-md:pt-1 max-md:pb-2";

/**
 * The main buttons at the bottom of a one-column page (below the `md` width). Put them last
 * in their column: sticking only keeps them from dropping below the screen, so anything
 * after them would scroll them off the top.
 */
export const STICKY_ACTIONS =
  "max-md:sticky max-md:bottom-0 max-md:z-30 max-md:-mx-4 max-md:border-t max-md:border-border max-md:bg-bg/95 max-md:px-4 max-md:pt-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:backdrop-blur";

/** The same, for a page that goes to one column below the `lg` width (Scan Lab). */
export const STICKY_STAGE_LG =
  "max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:-mx-4 max-lg:bg-bg max-lg:px-4 max-lg:pt-1 max-lg:pb-2";

export const STICKY_ACTIONS_LG =
  "max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-lg:-mx-4 max-lg:border-t max-lg:border-border max-lg:bg-bg/95 max-lg:px-4 max-lg:pt-2 max-lg:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-lg:backdrop-blur";
