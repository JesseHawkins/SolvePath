/**
 * Home (M8.5): about you. Carry on where you left off, your cube, your times, a Coach tip,
 * a pattern to try, and quick links. It only reads what's already saved on this device.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { PATTERNS } from "@solvepath/algs";
import { APP_NAME } from "@solvepath/config";
import { applyMoves, parseAlg, solvedState } from "@solvepath/cube-core";
import { COURSES } from "@solvepath/learning";
import { moveCount } from "@solvepath/solvers";
import { averageOf, effectiveMs, formatAverage, formatTime } from "@solvepath/timer";
import { CubeThumb } from "../components/CubeThumb";
import { NavIcon } from "../components/Layout";
import { navIcon, type NavKey } from "../components/nav";
import { GuideLink } from "../guide/GuideLink";
import { CoachCard } from "../learn/Coach";
import { lessonStatuses } from "../learn/data";
import { courseText, lessonTitle } from "../learn/text";
import { useSavedCube } from "../solver/savedCube";
import { sessionSolves } from "../timer/data";
import { useTimerSettings } from "../timer/settings";
import { asTimed } from "../timer/timed";
import { lessonPath } from "../learn/paths";

const QUICK: NavKey[] = ["scan", "timer", "patterns", "guide"];

/** The first lesson not done yet, in course order. */
function nextLesson(statuses: Record<string, string>) {
  for (const course of COURSES) {
    const i = course.lessons.findIndex((l) => statuses[l.id] !== "done");
    if (i >= 0) return { course, lesson: course.lessons[i]!, number: i + 1 };
  }
  return null;
}

/** A different pattern each day (the same one all day). */
function patternOfTheDay() {
  const day = Math.floor(Date.now() / 86_400_000);
  return PATTERNS[day % PATTERNS.length]!;
}

export function Home() {
  const { t } = useTranslation();
  const statuses = useLiveQuery(lessonStatuses, []);
  const sessionId = useTimerSettings((s) => s.sessionId);
  const solves = useLiveQuery(
    () => (sessionId ? sessionSolves(sessionId) : Promise.resolve([])),
    [sessionId],
  );
  const moves = useSavedCube((s) => s.moves);

  const started = Object.keys(statuses ?? {}).length > 0 || (solves?.length ?? 0) > 0;
  const next = statuses ? nextLesson(statuses) : null;
  const timed = asTimed(solves ?? []);
  const ao5 = timed.length >= 5 ? averageOf(timed.slice(-5)) : null;
  const best = timed.length > 0 ? Math.min(...timed.map(effectiveMs)) : null;
  const pattern = patternOfTheDay();
  const patternKey = pattern.id.slice("pattern.".length) as "superflip";
  const patternName = t(`patterns.names.${patternKey}`);
  let cube = solvedState();
  try {
    cube = applyMoves(cube, parseAlg(moves));
  } catch {
    // A saved cube that doesn't read back is shown solved.
  }

  return (
    <section aria-labelledby="home-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="home-heading" className="sp-title">
          {started ? t("home.welcomeBack") : t("home.heading", { appName: APP_NAME })}
        </h1>
        <p className="text-lg text-muted">{t("home.tagline")}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <div
          className="sp-card flex items-center gap-6 p-6 max-sm:flex-col-reverse max-sm:items-start lg:col-span-2 lg:p-8"
          data-testid="home-next"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="sp-eyebrow">
              <GuideLink anchor="feature.home">{t("home.nextTitle")}</GuideLink>
            </p>
            {next ? (
              <>
                <h2 className="font-display text-3xl font-bold tracking-tight lg:text-4xl">
                  {t("home.ready", { lesson: lessonTitle(t, next.lesson.id) })}
                </h2>
                <p className="text-muted">
                  {t("home.lessonOf", {
                    n: next.number,
                    count: next.course.lessons.length,
                    course: courseText(t, next.course.id).title,
                  })}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display text-3xl font-bold tracking-tight lg:text-4xl">
                  {t("home.allDone")}
                </h2>
                <p className="text-muted">{t("home.allDoneAbout")}</p>
              </>
            )}
            <div className="mt-1 flex flex-wrap gap-2">
              <Link
                to={next ? lessonPath(next.lesson.id) : "/learn"}
                className="sp-btn-primary px-6"
              >
                {started ? t("home.carryOn") : t("home.start")}
              </Link>
              <Link to="/solve" className="sp-btn">
                {t("home.solveMine")}
              </Link>
            </div>
          </div>
          <Link to="/solve" className="shrink-0" aria-label={t("home.yourCube")}>
            <CubeThumb state={cube} className="size-28 lg:size-40" />
          </Link>
        </div>

        <div className="sp-card flex flex-col gap-2 p-6" data-testid="home-times">
          <h2 className="sp-eyebrow">
            <GuideLink anchor="timer.stats">{t("home.times")}</GuideLink>
          </h2>
          {ao5 !== null || best !== null ? (
            <>
              <p className="font-mono text-5xl font-bold tabular-nums">
                {ao5 !== null ? formatAverage(ao5) : formatTime(best!)}
              </p>
              <p className="text-muted">
                {ao5 !== null ? t("home.ao5") : t("home.single")}{" "}
                {best !== null && t("home.best", { time: formatTime(best) })}
              </p>
            </>
          ) : (
            <p className="text-muted">{t("home.noTimes")}</p>
          )}
          <Link to="/timer" className="sp-btn mt-auto self-start">
            {t("home.toTimer")}
          </Link>
        </div>

        <CoachCard />

        <div className="sp-card flex items-center gap-4 p-6" data-testid="home-pattern">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="sp-eyebrow">{t("home.patternOfDay")}</h2>
            <p className="font-display text-2xl font-bold">{patternName}</p>
            <p className="text-sm text-muted">
              {t("patterns.moves", { count: moveCount(parseAlg(pattern.moves)) })}
            </p>
            <Link
              to={`/solve?pattern=${patternKey}`}
              className="sp-btn mt-2 self-start"
              aria-label={`${t("patterns.make")}: ${patternName}`}
            >
              {t("patterns.make")}
            </Link>
          </div>
          <CubeThumb
            state={applyMoves(solvedState(), parseAlg(pattern.moves))}
            label={t("patterns.picture", { name: patternName })}
            className="size-24 shrink-0"
          />
        </div>

        <nav aria-label={t("home.quick")} className="sp-card p-3">
          <ul className="grid grid-cols-2 gap-1">
            {QUICK.map((key) => (
              <li key={key}>
                <Link
                  to={`/${key}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-raised"
                >
                  <span className="text-accent">
                    <NavIcon d={navIcon(key)} />
                  </span>
                  {t(`nav.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
