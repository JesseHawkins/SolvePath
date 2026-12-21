/**
 * Drills (spec 5.7): practice one step on its own. Each drill makes a fresh cube with
 * everything before that step done (by the method's own moves), to set up on Solve.
 */
import { tellIfFails } from "../components/notice";
import { COURSES, DRILLS, type DrillDef } from "@solvepath/learning";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { practiceName } from "../learn/names";
import { courseText } from "../learn/text";
import { askSolver } from "../solver/client";

const panel = "sp-card p-4";
const primary = "sp-btn-primary";

/** Drills by course, in course order (each drill under the course that teaches it). */
function drillGroups(): { course: (typeof COURSES)[number]; drills: DrillDef[] }[] {
  const seen = new Set<string>();
  const groups = COURSES.map((course) => {
    const drills = course.lessons
      .map((l) => DRILLS.find((d) => d.id === l.drill))
      .filter((d): d is DrillDef => d !== undefined && !seen.has(d.id));
    drills.forEach((d) => seen.add(d.id));
    return { course, drills };
  });
  // Drills no lesson uses go under their method's course.
  for (const d of DRILLS) {
    if (seen.has(d.id)) continue;
    groups.find((g) => g.course.id === d.method)?.drills.push(d);
  }
  return groups.filter((g) => g.drills.length > 0);
}

export function Drills() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const start = (id: string) => {
    setBusy(id);
    tellIfFails(
      askSolver((s) => s.drill(id))
        .then((made) => {
          if (made) {
            void navigate(
              `/solve?practice=${encodeURIComponent(id)}&setup=${encodeURIComponent(made.setup)}`,
            );
          }
        })
        .finally(() => setBusy(null)),
    );
  };
  return (
    <section aria-labelledby="drills-heading" className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted mb-3">
          <Link to="/learn" className="inline-block min-h-6 py-1 underline">
            {t("learn.heading")}
          </Link>
        </p>
        <h1 id="drills-heading" className="sp-title">
          <GuideLink anchor="learn.drills">{t("learn.drills.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("learn.drills.intro")}</p>
      </div>
      {drillGroups().map(({ course, drills }) => (
        <div key={course.id} className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{courseText(t, course.id).title}</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {drills.map((d) => {
              const name = practiceName(t, d.id);
              return (
                <li
                  key={d.id}
                  className={`${panel} flex items-center justify-between gap-3`}
                  data-testid="drill"
                >
                  <span className="font-semibold">{name}</span>
                  <button
                    type="button"
                    className={primary}
                    disabled={busy !== null}
                    aria-label={`${t("learn.drills.start")}: ${name}`}
                    onClick={() => start(d.id)}
                  >
                    {busy === d.id ? t("learn.lesson.making") : t("learn.drills.start")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
