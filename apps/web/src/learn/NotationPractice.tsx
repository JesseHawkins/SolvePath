/**
 * The Notation lesson's practice (spec 5.7): one turn at a time, "Show me" plays it, then
 * you pick the turn yourself from a few buttons and the cube shows what you did.
 */
import {
  formatAlg,
  parseAlg,
  solvedState,
  statesEqual,
  applyMoves,
  type Move,
} from "@solvepath/cube-core";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { STICKY_STAGE } from "../components/phoneLayout";
import { CubeView } from "../cube3d/CubeView";
import { createCubeStore } from "../cube3d/store";
import { shuffle } from "@solvepath/learning";
import { moveText } from "../solver/labels";

const TURNS = parseAlg("R R' R2 L L' U U' D D' F F' B B'");
const ALL = parseAlg("R R' R2 L L' L2 U U' U2 D D' D2 F F' F2 B B' B2");

const button =
  "min-h-11 min-w-14 rounded-xl bg-raised px-3 font-mono text-lg font-semibold hover:bg-border";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

/** The turn and five others to pick from (the same side's other ways first). */
function choicesFor(want: Move): Move[] {
  const same = ALL.filter((m) => m.family === want.family && m.amount !== want.amount);
  const others = shuffle(
    ALL.filter((m) => m.family !== want.family),
    Math.random,
  ).slice(0, 5 - same.length);
  return shuffle([want, ...same, ...others], Math.random);
}

export function NotationPractice({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const store = useMemo(() => createCubeStore(), []);
  const [index, setIndex] = useState(0);
  const want = TURNS[index];
  const [choices, setChoices] = useState(() => choicesFor(TURNS[0]!));
  const [result, setResult] = useState<{ right: boolean; did: Move } | null>(null);

  const goal = want ? applyMoves(solvedState(), [want]) : null;

  const show = () => {
    if (!want) return;
    store.getState().setState(solvedState());
    store.getState().doMoves([want]);
    setResult(null);
  };
  const tryMove = (move: Move) => {
    store.getState().setState(solvedState());
    store.getState().doMoves([move]);
    setResult({
      right: goal !== null && statesEqual(applyMoves(solvedState(), [move]), goal),
      did: move,
    });
  };
  const next = () => {
    const n = index + 1;
    setIndex(n);
    setResult(null);
    store.getState().setState(solvedState());
    if (TURNS[n]) setChoices(choicesFor(TURNS[n]));
    else onDone();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2" data-testid="notation">
      <div className={STICKY_STAGE}>
        <div className="aspect-square w-full max-w-[min(100%,60dvh)]">
          <CubeView store={store} label={t("learn.lesson.cube")} interactive={false} />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {want ? (
          <>
            <p className="text-sm text-muted">
              {t("learn.notation.progress", { n: index + 1, count: TURNS.length })}
            </p>
            <p className="text-5xl font-bold" data-testid="notation-move">
              {formatAlg([want])}
            </p>
            <p>{moveText(t, want)}</p>
            <button type="button" className={`${primary} self-start`} onClick={show}>
              {t("learn.notation.show")}
            </button>
            <p className="font-semibold">
              {t("learn.notation.yourTurn", { move: formatAlg([want]) })}
            </p>
            <div className="flex flex-wrap gap-2" role="group">
              {choices.map((m) => (
                <button
                  key={formatAlg([m])}
                  type="button"
                  className={button}
                  aria-label={t("learn.notation.turn", { move: formatAlg([m]) })}
                  onClick={() => tryMove(m)}
                >
                  {formatAlg([m])}
                </button>
              ))}
            </div>
            {result && (
              <p
                role="status"
                className={result.right ? "font-semibold text-success" : "font-semibold"}
                data-testid="notation-result"
              >
                {result.right
                  ? t("learn.notation.right")
                  : t("learn.notation.wrong", {
                      move: formatAlg([result.did]),
                      want: formatAlg([want]),
                    })}
              </p>
            )}
            {result?.right && (
              <button type="button" className={`${primary} self-start`} onClick={next}>
                {t("learn.notation.next")}
              </button>
            )}
          </>
        ) : (
          <p className="text-xl font-bold text-success" role="status">
            {t("learn.notation.allDone")}
          </p>
        )}
      </div>
    </div>
  );
}
