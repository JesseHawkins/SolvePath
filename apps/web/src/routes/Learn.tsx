/**
 * The Learning Center (spec 5.7): courses in order, each lesson's progress, and the
 * practice tools.
 */
import { COURSES } from "@solvepath/learning";
import { useLiveQuery } from "dexie-react-hooks";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { CoachCard } from "../learn/Coach";
import { lessonStatuses } from "../learn/data";
import { courseText, lessonTitle } from "../learn/text";

const panel = "sp-card p-4";
export const lessonPath = (id: string) => `/learn/${id.replace(".", "/")}`;

export function Learn() {
  const { t } = useTranslation();
  const statuses = useLiveQuery(lessonStatuses, []) ?? {};
  const tools = [
    { to: "/learn/drills", name: t("learn.tools.drills"), about: t("learn.tools.drillsAbout") },
    {
      to: "/learn/trainers",
      name: t("learn.tools.trainers"),
      about: t("learn.tools.trainersAbout"),
    },
    { to: "/learn/quiz", name: t("learn.tools.quiz"), about: t("learn.tools.quizAbout") },
    { to: "/learn/algs", name: t("learn.tools.algs"), about: t("learn.tools.algsAbout") },
  ];

  return (
    <section aria-labelledby="learn-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="learn-heading" className="sp-title">
          <GuideLink anchor="feature.learn">{t("learn.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("learn.intro")}</p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <CoachCard />

          <div className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">{t("learn.coursesTitle")}</h2>
            <p>{t("learn.path")}</p>
            <ol className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {COURSES.map((course, n) => {
                const text = courseText(t, course.id);
                const done = course.lessons.filter((l) => statuses[l.id] === "done").length;
                return (
                  <li key={course.id} className={`${panel} flex flex-col`} data-testid="course">
                    <h3 className="text-lg font-semibold">
                      {n + 1}. {text.title}
                    </h3>
                    <p className="text-sm text-muted">{text.about}</p>
                    <p className="mt-1 text-sm font-medium" data-testid="course-progress">
                      {t("learn.lessonsDone", { done, count: course.lessons.length })}
                    </p>
                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-raised"
                      role="presentation"
                    >
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${(100 * done) / course.lessons.length}%` }}
                      />
                    </div>
                    <ol className="mt-3 flex flex-col gap-1">
                      {course.lessons.map((lesson) => {
                        const status = statuses[lesson.id] ?? "new";
                        return (
                          <li key={lesson.id} className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={`inline-block size-3 shrink-0 rounded-full border-2 ${
                                status === "done"
                                  ? "border-success bg-success"
                                  : status === "started"
                                    ? "border-accent"
                                    : "border-border"
                              }`}
                            />
                            <Link
                              to={lessonPath(lesson.id)}
                              className="min-h-11 content-center underline-offset-4 hover:underline"
                            >
                              {lessonTitle(t, lesson.id)}
                              <span className="sr-only"> ({t(`learn.status.${status}`)})</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* The practice tools: one tinted box beside the courses, so they don't look like more
          courses. */}
        <aside
          aria-labelledby="learn-tools-heading"
          className="flex flex-col gap-3 self-start rounded-[1.125rem] border-2 border-accent/35 bg-accent/[0.07] p-4 backdrop-blur-xl xl:sticky xl:top-8"
          data-testid="learn-tools"
        >
          <h2 id="learn-tools-heading" className="sp-eyebrow px-1 text-accent">
            {t("learn.practiceTitle")}
          </h2>
          <ul className="flex flex-col gap-1">
            {tools.map((tool) => (
              <li key={tool.to}>
                <Link
                  to={tool.to}
                  className="group flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-raised"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-lg font-semibold">{tool.name}</span>
                    <span className="text-sm text-muted">{tool.about}</span>
                  </span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="size-5 shrink-0 text-muted group-hover:text-accent"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7.5 4.5 13 10l-5.5 5.5" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
