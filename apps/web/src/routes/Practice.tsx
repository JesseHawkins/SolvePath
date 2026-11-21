/**
 * Practice positions (PLAN.md 7.4): cubes to set up on your real cube and solve.
 * Picking one opens Solve with it loaded; Solve can walk you through setting it up.
 */
import { PRACTICE, practiceSetup, type PracticeEntry } from "@solvepath/algs";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { moveCount } from "@solvepath/solvers";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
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
  const [params, setParams] = useSearchParams();
  const detail = useRef<HTMLDivElement>(null);
  const [pictures] = useState(() =>
    Object.fromEntries(PRACTICE.map((p) => [p.id, practiceSetup(p, sampleRandom())])),
  );
  const picked = PRACTICE.find((p) => practiceKey(p.id) === params.get("p")) ?? PRACTICE[0]!;

  const start = (entry: PracticeEntry) => {
    const setup = practiceSetup(entry);
    void navigate(
      `/solve?practice=${encodeURIComponent(entry.id)}&setup=${encodeURIComponent(setup)}`,
    );
  };
  const pick = (entry: PracticeEntry) => {
    setParams({ p: practiceKey(entry.id) }, { replace: true });
    // On a phone the picked one is above the list: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detail.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  const key = practiceKey(picked.id);
  const name = t(`practice.names.${key}`);
  const moves = moveCount(parseAlg(pictures[picked.id]!));

  return (
    <section aria-labelledby="practice-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="practice-heading" className="sp-title">
          <GuideLink anchor="feature.practice">{t("practice.heading")}</GuideLink>
        </h1>
        <p className="text-muted">{t("practice.intro")}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div
          ref={detail}
          className="sp-card flex scroll-mt-20 flex-col gap-4 p-5 lg:sticky lg:top-8 lg:col-start-2 lg:row-start-1 lg:self-start"
          data-testid="practice-detail"
        >
          <div className="flex items-center gap-4 lg:flex-col lg:items-stretch">
            <CubeThumb
              state={applyMoves(solvedState(), parseAlg(pictures[picked.id]!))}
              label={t("patterns.picture", { name })}
              className="size-24 shrink-0 lg:size-48 lg:self-center"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="font-display text-2xl font-bold">{name}</h2>
              <p className="text-sm text-muted">
                {t(`patterns.difficulty.${picked.level}`)} ·{" "}
                {picked.kind === "scramble"
                  ? t("practice.newEachTime")
                  : t("patterns.moves", { count: moves })}
              </p>
            </div>
          </div>
          <p>{t(`practice.about.${key}`)}</p>
          <button
            type="button"
            onClick={() => start(picked)}
            className="sp-btn-primary min-h-12 text-lg"
            aria-label={`${t("practice.start")}: ${name}`}
          >
            {t("practice.start")}
          </button>
        </div>

        <ul
          aria-label={t("practice.heading")}
          className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3 lg:col-start-1 lg:row-start-1 xl:grid-cols-4 2xl:grid-cols-5"
        >
          {PRACTICE.map((p) => {
            const pName = t(`practice.names.${practiceKey(p.id)}`);
            const chosen = p.id === picked.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => pick(p)}
                  data-testid="practice-card"
                  className={`sp-card flex h-full w-full flex-col items-center gap-1 p-3 text-center ${
                    chosen ? "sp-picked" : "hover:border-accent"
                  }`}
                >
                  <CubeThumb
                    state={applyMoves(solvedState(), parseAlg(pictures[p.id]!))}
                    className="size-16"
                  />
                  <span className="text-sm font-semibold">{pName}</span>
                  <span className="text-xs text-muted">{t(`patterns.difficulty.${p.level}`)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
