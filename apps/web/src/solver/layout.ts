/**
 * The panels beside the cube. A computer gets three columns: getting ready (or the plan) on
 * the left, the cube in the middle, choices (or this step) on the right. A tablet stacks both
 * groups beside the cube. A phone puts every panel in one column, in its own order.
 */
export const SIDE =
  "flex flex-col gap-4 max-md:gap-3 md:col-start-2 md:row-span-2 md:row-start-1 xl:contents";
export const LEFT =
  "flex flex-col gap-4 max-md:contents xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:self-start";
export const RIGHT =
  "flex flex-col gap-4 max-md:contents xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:self-start";
