/**
 * The Coach card (spec 5.7, PLAN.md 8.4): one to three next steps from plain rules, each
 * with its reason (your numbers) and "Why?" (the rule itself). Nothing leaves the device.
 */
import { COACH_RULES, coach, type Suggestion } from "@solvepath/learning";
import type { TFunction } from "i18next";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { GuideLink } from "../guide/GuideLink";
import { guidePathFor } from "../guide/data";
import { lessonPath } from "../routes/Learn";
import { solver } from "../solver/client";
import { coachInput } from "./data";
import { caseTitle } from "./names";
import { useLearnPrefs } from "./prefs";
import { lessonTitle } from "./text";

const panel = "rounded-2xl border-2 border-accent bg-surface p-4";
const primary =
  "inline-flex min-h-11 items-center rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";
const button = "min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border";

/** The player's numbers, ready for words (ids become names). */
function reasonParams(t: TFunction, s: Suggestion): Record<string, string | number> {
  const out: Record<string, string | number> = { ...s.numbers };
  if (typeof s.numbers.lesson === "string") out.lesson = lessonTitle(t, s.numbers.lesson);
  if (typeof s.numbers.case === "string") out.case = caseTitle(t, s.numbers.case);
  return out;
}

/** The rule's own thresholds, for "Why?" (shares as percents). */
export function whyParams(ruleId: string): Record<string, number> {
  const n = COACH_RULES.find((r) => r.id === ruleId)?.numbers ?? {};
  const out: Record<string, number> = { ...n };
  if (n.share !== undefined) out.share = Math.round(n.share * 100);
  if (n.accuracy !== undefined) out.accuracy = Math.round(n.accuracy * 100);
  if (n.seconds !== undefined) out.limit = n.seconds;
  if (n.ao12Seconds !== undefined) out.limit = n.ao12Seconds;
  if (n.tries !== undefined) out.minTries = n.tries;
  if (n.due !== undefined) out.minDue = n.due;
  if (n.known !== undefined) out.minKnown = n.known;
  if (n.solves !== undefined) out.minSolves = n.solves;
  if (n.days !== undefined) out.minDays = n.days;
  return out;
}

type RuleKey = `learn.coach.rules.${string}.${"title" | "reason" | "why"}`;
const ruleText = (t: TFunction, id: string, part: "title" | "reason" | "why", params: object) =>
  (t as unknown as (k: RuleKey, p: object) => string)(`learn.coach.rules.${id}.${part}`, params);

export function CoachCard() {
  const { t } = useTranslation();
  const [tips, setTips] = useState<Suggestion[] | null>(null);
  useEffect(() => {
    let live = true;
    void coachInput().then((input) => {
      if (!live) return;
      const found = coach(input);
      setTips(found);
      useLearnPrefs.getState().showedCoach(found.map((s) => s.rule));
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className={panel} data-testid="coach">
      <h2 className="text-xl font-semibold">
        <GuideLink anchor="learn.coach">{t("learn.coach.heading")}</GuideLink>
      </h2>
      {tips !== null && tips.length === 0 && <p className="mt-2">{t("learn.coach.none")}</p>}
      <ul className="mt-2 flex flex-col gap-4">
        {tips?.map((tip) => (
          <Tip key={tip.rule} tip={tip} />
        ))}
      </ul>
    </div>
  );
}

function Tip({ tip }: { tip: Suggestion }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [why, setWhy] = useState(false);
  const [busy, setBusy] = useState(false);
  const params = reasonParams(t, tip);
  const { action } = tip;

  const startDrill = (id: string) => {
    setBusy(true);
    void solver()
      .drill(id)
      .then((made) => {
        setBusy(false);
        if (made) {
          void navigate(
            `/solve?practice=${encodeURIComponent(id)}&setup=${encodeURIComponent(made.setup)}`,
          );
        }
      });
  };
  const to = action.lesson
    ? lessonPath(action.lesson)
    : action.trainer
      ? `/learn/trainers?set=${action.trainer}`
      : action.page
        ? `/${action.page}`
        : action.guide
          ? guidePathFor(action.guide)
          : null;

  return (
    <li className="flex flex-col gap-2" data-testid="coach-tip" data-rule={tip.rule}>
      <p className="text-lg font-semibold">{ruleText(t, tip.rule, "title", params)}</p>
      <p>{ruleText(t, tip.rule, "reason", params)}</p>
      {why && (
        <p className="text-sm text-muted" data-testid="coach-why">
          {ruleText(t, tip.rule, "why", whyParams(tip.rule))}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {action.drill ? (
          <button
            type="button"
            className={primary}
            disabled={busy}
            onClick={() => startDrill(action.drill!)}
          >
            {t("learn.coach.go")}
          </button>
        ) : (
          to && (
            <Link to={to} className={primary}>
              {t("learn.coach.go")}
            </Link>
          )
        )}
        <button type="button" className={button} aria-expanded={why} onClick={() => setWhy(!why)}>
          {why ? t("learn.coach.hideWhy") : t("learn.coach.why")}
        </button>
      </div>
    </li>
  );
}
