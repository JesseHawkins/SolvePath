/**
 * One case's page (spec 5.7): its picture, every checked algorithm with its source, your
 * pick ("My algorithms"), how often you've done it, where else it's used, and practice.
 */
import { caseById, defaultAlg, TWO_LOOK, type CaseEntry } from "@solvepath/algs";
import { parseAlg } from "@solvepath/cube-core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { CaseImage } from "../learn/CasePicture";
import { lessonsFor } from "../learn/cases";
import { caseTitle } from "../learn/names";
import { useLearnPrefs } from "../learn/prefs";
import { lessonTitle } from "../learn/text";
import { solver } from "../solver/client";
import { lessonPath } from "./Learn";

const panel = "rounded-2xl border border-border bg-surface p-4";
const button =
  "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border disabled:opacity-60";
const primary =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

/** Turns, not counting whole-cube turns (x, y, z). */
const turns = (moves: string) =>
  parseAlg(moves).filter((m) => m.family !== "x" && m.family !== "y" && m.family !== "z").length;

/** Ids a guided solve counts for this case (its own, and its 2-look algorithm's). */
function runIds(entry: CaseEntry): string[] {
  const two = [
    ...TWO_LOOK.cornerOrientation.filter((c) => c.oll === entry.id),
    ...TWO_LOOK.edgePermutation.filter((c) => c.pll === entry.id),
  ].map((c) => c.id);
  return [entry.id, ...two];
}

/** Trainer sets this case is in, for "Train this set". */
function trainerSet(entry: CaseEntry): string | null {
  if (TWO_LOOK.cornerOrientation.some((c) => c.oll === entry.id)) return "ocll";
  if (TWO_LOOK.edgePermutation.some((c) => c.pll === entry.id)) return "epll";
  return entry.set === "f2l" ? null : entry.set;
}

export function AlgCase() {
  const { caseId = "" } = useParams();
  const entry = caseById(caseId);
  return entry ? <CaseView key={entry.id} entry={entry} /> : <CaseMissing />;
}

function CaseMissing() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-4">
      <p>{t("learn.algs.notFound")}</p>
      <Link to="/learn/algs" className="underline">
        {t("learn.algs.back")}
      </Link>
    </section>
  );
}

function CaseView({ entry }: { entry: CaseEntry }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const title = caseTitle(t, entry.id);
  const preferred = useLearnPrefs((s) => s.preferred[entry.id]);
  const prefer = useLearnPrefs((s) => s.prefer);
  const runs = useLearnPrefs((s) => runIds(entry).reduce((n, id) => n + (s.runs[id] ?? 0), 0));
  const usual = defaultAlg(entry);
  const using = preferred ?? usual;
  const lessons = lessonsFor(entry);
  const set = trainerSet(entry);
  const [busy, setBusy] = useState(false);

  const practice = () => {
    setBusy(true);
    void solver()
      .caseCube(entry.id)
      .then((made) => {
        setBusy(false);
        void navigate(
          `/solve?practice=${encodeURIComponent(entry.id)}&setup=${encodeURIComponent(made.setup)}`,
        );
      });
  };

  return (
    <section aria-labelledby="case-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">
          <Link to="/learn" className="underline">
            {t("learn.heading")}
          </Link>{" "}
          ·{" "}
          <Link to="/learn/algs" className="underline">
            {t("learn.algs.heading")}
          </Link>
        </p>
        <h1 id="case-heading" className="text-3xl font-bold">
          {title}
        </h1>
        <p className="text-muted">{t("learn.algs.group", { group: entry.group })}</p>
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <CaseImage
          entryId={entry.id}
          label={t("learn.algs.picture", { name: title })}
          className="w-40 shrink-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p data-testid="case-runs">
            {runs === 0 ? t("learn.algs.runsNone") : t("learn.algs.runs", { count: runs })}
          </p>
          {lessons.length > 0 && (
            <p>
              {t("learn.algs.alsoIn")}:{" "}
              {lessons.map((l, i) => (
                <span key={l.id}>
                  {i > 0 && ", "}
                  <Link to={lessonPath(l.id)} className="underline">
                    {lessonTitle(t, l.id)}
                  </Link>
                </span>
              ))}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {entry.set !== "f2l" && (
              <button type="button" className={primary} disabled={busy} onClick={practice}>
                {t("learn.algs.practiceIt")}
              </button>
            )}
            {set && (
              <Link to={`/learn/trainers?set=${set}`} className={`${button} content-center`}>
                {t("learn.algs.trainIt")}
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className={panel}>
        <h2 className="mb-3 text-lg font-semibold">
          <GuideLink anchor="learn.my-algs">{t("learn.algs.choices")}</GuideLink>
        </h2>
        <ul className="flex flex-col gap-4">
          {entry.algs.map((alg) => {
            const chosen = alg.moves === using;
            return (
              <li
                key={alg.moves}
                className={`flex flex-col gap-1 rounded-xl border-2 p-3 ${chosen ? "border-accent" : "border-transparent"}`}
                data-testid="case-alg"
                data-chosen={chosen || undefined}
              >
                <p className="font-mono text-lg">{alg.moves}</p>
                <p className="text-sm text-muted">
                  {t("learn.algs.moves", { count: turns(alg.moves) })}
                  {alg.moves === usual && <> · {t("learn.algs.default")}</>} ·{" "}
                  <a href={alg.source} className="underline" rel="noreferrer" target="_blank">
                    {t("learn.algs.source")}: {new URL(alg.source).hostname}
                  </a>
                </p>
                {chosen ? (
                  <p className="font-semibold text-success">{t("learn.algs.using")}</p>
                ) : (
                  <button
                    type="button"
                    className={`${button} self-start`}
                    onClick={() => prefer(entry.id, alg.moves === usual ? null : alg.moves)}
                  >
                    {t("learn.algs.useThis")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {preferred !== undefined && (
          <button type="button" className={`${button} mt-3`} onClick={() => prefer(entry.id, null)}>
            {t("learn.algs.backToDefault")}
          </button>
        )}
      </div>
    </section>
  );
}
