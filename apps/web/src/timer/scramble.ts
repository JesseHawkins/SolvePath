/**
 * Scrambles for the timer: random-state ones from cubing.js (like competitions, made in
 * its own worker), or easy 8-move ones for beginners. The next one is made while you solve.
 */
import { easyScramble } from "@solvepath/algs";
import { formatAlg } from "@solvepath/cube-core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScrambleKind } from "./settings";

export const EASY_LENGTH = 8;

async function makeScramble(kind: ScrambleKind): Promise<string> {
  if (kind === "easy") return formatAlg(easyScramble(EASY_LENGTH));
  const { randomScrambleForEvent } = await import("cubing/scramble");
  return (await randomScrambleForEvent("333")).toString();
}

export function useScramble(kind: ScrambleKind): { scramble: string | null; next: () => void } {
  const [made, setMade] = useState<{ kind: ScrambleKind; text: string } | null>(null);
  const upcoming = useRef<{ kind: ScrambleKind; text: Promise<string> } | null>(null);
  /** Goes up with every scramble asked for, so a late answer to an old question is dropped. */
  const turn = useRef(0);

  const show = useCallback((which: ScrambleKind) => {
    const waiting = upcoming.current?.kind === which ? upcoming.current.text : makeScramble(which);
    upcoming.current = null;
    const mine = ++turn.current;
    void waiting.then((text) => {
      if (mine !== turn.current) return;
      setMade({ kind: which, text });
      upcoming.current = { kind: which, text: makeScramble(which) };
    });
  }, []);

  useEffect(() => {
    show(kind);
    const asked = turn;
    return () => {
      asked.current++;
    };
  }, [kind, show]);

  const next = useCallback(() => {
    setMade(null);
    show(kind);
  }, [kind, show]);

  return { scramble: made?.kind === kind ? made.text : null, next };
}
