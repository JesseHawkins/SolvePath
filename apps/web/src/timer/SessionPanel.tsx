/** Picking, adding and deleting sessions. */
import { tellIfFails } from "../components/notice";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import {
  addSession,
  deleteSession,
  SESSION_NAMES,
  type SessionName,
  type SessionRecord,
} from "./data";

const button = "sp-btn";
const panel = "sp-card p-4";
const select = "sp-field";

export function SessionPanel({
  sessions,
  current,
  count,
  label,
  onPick,
}: {
  sessions: readonly SessionRecord[];
  current: string | null;
  count: number;
  label: (s: SessionRecord) => string;
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState<SessionName>("practice");
  const [confirming, setConfirming] = useState(false);
  const here = sessions.find((s) => s.id === current);
  return (
    <div className={`${panel} flex flex-col gap-3`} data-testid="timer-sessions">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">
          <GuideLink anchor="timer.sessions">{t("timer.sessions.label")}</GuideLink>
        </span>
        <select
          className={select}
          value={current ?? ""}
          onChange={(e) => {
            setConfirming(false);
            onPick(e.target.value);
          }}
        >
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {label(s)}
            </option>
          ))}
        </select>
      </label>
      {adding ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm">
            {t("timer.sessions.name")}
            <select
              className={select}
              value={name}
              onChange={(e) => setName(e.target.value as SessionName)}
            >
              {SESSION_NAMES.map((n) => (
                <option key={n} value={n}>
                  {t(`timer.sessionNames.${n}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                tellIfFails(addSession(name).then((s) => onPick(s.id)));
                setAdding(false);
              }}
            >
              {t("timer.sessions.add")}
            </button>
            <button type="button" className={button} onClick={() => setAdding(false)}>
              {t("timer.sessions.cancel")}
            </button>
          </div>
        </div>
      ) : confirming && here ? (
        <div className="flex flex-col gap-2" role="alert">
          <p>{t("timer.sessions.confirm", { name: label(here), count })}</p>
          <div className="flex gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                tellIfFails(deleteSession(here.id));
                setConfirming(false);
              }}
            >
              {t("timer.sessions.yes")}
            </button>
            <button type="button" className={button} onClick={() => setConfirming(false)}>
              {t("timer.sessions.keep")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => setAdding(true)}>
            {t("timer.sessions.new")}
          </button>
          {sessions.length > 1 && (
            <button type="button" className={button} onClick={() => setConfirming(true)}>
              {t("timer.sessions.delete")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
