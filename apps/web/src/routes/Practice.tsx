/**
 * Practice positions (PLAN.md 7.4): cubes to set up on your real cube and solve.
 * Picking one opens Solve with it loaded; Solve can walk you through setting it up.
 */
import { PRACTICE, practiceSetup, type PracticeEntry } from "@solvepath/algs";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { moveCount } from "@solvepath/solvers";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { CubeThumb } from "../components/CubeThumb";
import { GuideLink } from "../guide/GuideLink";

/** A practice entry's text key ("practice.oll-27" → "oll-27"). */
export const practiceKey = (id: string) => id.slice("practice.".length) as PracticeKey;
export type PracticeKey =
  | "scramble-3"
  | "scramble-5"
  | "scramble-8"
  | "f2l-1"
  | "oll-27"
  | "oll-26"
  | "pll-t"
  | "pll-ua"
  | "superflip";

/** A fixed example of each scramble for the pictures (a new one is made when picked). */
function sampleRandom() {
  let s = 11;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

export function Practice() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [pictures] = useState(() =>
    Object.fromEntries(PRACTICE.map((p) => [p.id, practiceSetup(p, sampleRandom())])),
  );

  const start = (entry: PracticeEntry) => {
    const setup = practiceSetup(entry);
    void navigate(
      `/solve?practice=${encodeURIComponent(entry.id)}&setup=${encodeURIComponent(setup)}`,
    );
  };

  return (
    <section aria-labelledby="practice-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="practice-heading" className="text-3xl font-bold">
          <GuideLink anchor="feature.practice">{t("practice.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("practice.intro")}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PRACTICE.map((p) => {
          const key = practiceKey(p.id);
          const name = t(`practice.names.${key}`);
          const moves = moveCount(parseAlg(pictures[p.id]!));
          return (
            <li
              key={p.id}
              className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4"
              data-testid="practice-card"
            >
              <CubeThumb
                state={applyMoves(solvedState(), parseAlg(pictures[p.id]!))}
                label={t("patterns.picture", { name })}
                className="size-20 shrink-0"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="font-semibold">{name}</h2>
                <p className="text-sm">{t(`practice.about.${key}`)}</p>
                <p className="text-sm text-muted">
                  {t(`patterns.difficulty.${p.level}`)} ·{" "}
                  {p.kind === "scramble"
                    ? t("practice.newEachTime")
                    : t("patterns.moves", { count: moves })}
                </p>
                <button
                  type="button"
                  onClick={() => start(p)}
                  className="inline-flex min-h-11 items-center self-start rounded-xl bg-accent px-4 font-semibold text-on-accent"
                  aria-label={`${t("practice.start")}: ${name}`}
                >
                  {t("practice.start")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
