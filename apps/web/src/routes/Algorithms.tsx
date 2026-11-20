/**
 * Algorithms (spec 5.7): every case, with a picture from above, and "My algorithms" (the
 * cases where you picked your own).
 */
import { caseById } from "@solvepath/algs";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { CaseImage } from "../learn/CasePicture";
import { CASE_SETS, casesIn } from "../learn/cases";
import { caseTitle } from "../learn/names";
import { useLearnPrefs } from "../learn/prefs";

const panel = "rounded-2xl border border-border bg-surface p-4";
export const casePath = (id: string) => `/learn/algs/${id}`;

export function Algorithms() {
  const { t } = useTranslation();
  const preferred = useLearnPrefs((s) => s.preferred);
  const mine = Object.keys(preferred)
    .map((id) => caseById(id))
    .filter((e) => e !== undefined);
  return (
    <section aria-labelledby="algs-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">
          <Link to="/learn" className="underline">
            {t("learn.heading")}
          </Link>
        </p>
        <h1 id="algs-heading" className="text-3xl font-bold">
          <GuideLink anchor="learn.algs">{t("learn.algs.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("learn.algs.intro")}</p>
      </div>

      <div className={panel} data-testid="my-algs">
        <h2 className="text-xl font-semibold">
          <GuideLink anchor="learn.my-algs">{t("learn.algs.mine")}</GuideLink>
        </h2>
        <p className="text-sm text-muted">{t("learn.algs.mineAbout")}</p>
        {mine.length === 0 ? (
          <p className="mt-2">{t("learn.algs.mineNone")}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1">
            {mine.map((e) => (
              <li key={e.id}>
                <Link
                  to={casePath(e.id)}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  {caseTitle(t, e.id)}
                </Link>
                : <span className="font-mono">{preferred[e.id]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {CASE_SETS.map((set) => {
        const cases = casesIn(set);
        return (
          <div key={set} className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">
              {t(`learn.algs.sets.${set}`)}{" "}
              <span className="text-base font-normal text-muted">
                {t("learn.algs.setCount", { count: cases.length })}
              </span>
            </h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
              {cases.map((entry) => {
                const title = caseTitle(t, entry.id);
                return (
                  <li key={`${set}-${entry.id}`}>
                    <Link
                      to={casePath(entry.id)}
                      className="flex h-full flex-col items-center gap-1 rounded-xl border border-border bg-surface p-2 text-center hover:border-accent"
                      data-testid="alg-case"
                    >
                      <CaseImage
                        entryId={entry.id}
                        label={t("learn.algs.picture", { name: title })}
                        className="w-20"
                      />
                      <span className="text-sm font-semibold">{title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
