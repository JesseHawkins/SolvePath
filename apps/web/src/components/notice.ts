/** One place to say that something failed, so no failure is silent. */
import { create } from "zustand";

export const useNotice = create<{ failed: boolean }>(() => ({ failed: false }));

/** Runs in the background, and tells the person if it fails. */
export function tellIfFails(work: Promise<unknown>): void {
  work.catch((error: unknown) => {
    console.error(error);
    useNotice.setState({ failed: true });
  });
}
