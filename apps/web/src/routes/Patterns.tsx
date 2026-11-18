import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PATTERNS } from "@solvepath/algs";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { moveCount } from "@solvepath/solvers";
import { CubeThumb } from "../components/CubeThumb";
import { GuideLink } from "../guide/GuideLink";

/** How hard a pattern is to make by hand, from how many moves it takes. */
function difficulty(moves: number): "easy" | "medium" | "hard" {
  if (moves <= 8) return "easy";
  if (moves <= 15) return "medium";
  return "hard";
}

export function Patterns() {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="patterns-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="patterns-heading" className="text-3xl font-bold">
          <GuideLink anchor="feature.patterns">{t("patterns.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("patterns.intro")}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PATTERNS.map((p) => {
          const key = p.id.slice("pattern.".length) as "superflip";
          const name = t(`patterns.names.${key}`);
          const moves = moveCount(parseAlg(p.moves));
          return (
            <li
              key={p.id}
              className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4"
              data-testid="pattern-card"
            >
              <CubeThumb
                state={applyMoves(solvedState(), parseAlg(p.moves))}
                label={t("patterns.picture", { name })}
                className="size-20 shrink-0"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="font-semibold">{name}</h2>
                <p className="text-sm text-muted">
                  {t(`patterns.difficulty.${difficulty(moves)}`)} ·{" "}
                  {t("patterns.moves", { count: moves })}
                </p>
                <Link
                  to={`/solve?pattern=${key}`}
                  className="inline-flex min-h-11 items-center self-start rounded-xl bg-accent px-4 font-semibold text-on-accent"
                  aria-label={`${t("patterns.make")}: ${name}`}
                >
                  {t("patterns.make")}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
