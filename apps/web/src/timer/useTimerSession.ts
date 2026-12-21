/** The Timer page's logic, apart from how it looks. */
import { tellIfFails } from "../components/notice";
import { isBusy, type TimerResult } from "@solvepath/timer";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addSolve,
  deleteSolve,
  ensureSession,
  listSessions,
  restoreSolve,
  sessionSolves,
  type SessionRecord,
  type SolveRecord,
} from "./data";
import { useScramble } from "./scramble";
import { useTimerSettings } from "./settings";
import { asTimed } from "./timed";
import { useTimer } from "./useTimer";

const NO_SESSIONS: SessionRecord[] = [];

/** Everything behind the Timer page: the session, its solves, the scramble, the clock, and undo. */
export function useTimerSession() {
  const settings = useTimerSettings();
  const sessionId = settings.sessionId;
  const setSettings = settings.set;

  const sessions = useLiveQuery(listSessions, []) ?? NO_SESSIONS;
  // Make sure there's a session to put solves in, also after this one is deleted.
  useEffect(() => {
    tellIfFails(
      ensureSession(sessionId).then((id) => {
        if (id !== sessionId) setSettings({ sessionId: id });
      }),
    );
  }, [sessionId, sessions, setSettings]);

  const solves = useLiveQuery(
    () => (sessionId ? sessionSolves(sessionId) : Promise.resolve([] as SolveRecord[])),
    [sessionId],
  );
  const list = useMemo(() => solves ?? [], [solves]);
  const timed = useMemo(() => asTimed(list), [list]);
  const { scramble, next: nextScramble } = useScramble(settings.scrambleKind);
  const [lastId, setLastId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [undo, setUndo] = useState<string | null>(null);

  const scrambleNow = useRef(scramble);
  useEffect(() => {
    scrambleNow.current = scramble;
  }, [scramble]);

  const onDone = useCallback(
    (result: TimerResult) => {
      if (!sessionId) return;
      tellIfFails(
        addSolve({
          session: sessionId,
          result,
          scramble: scrambleNow.current ?? "",
          scrambleKind: settings.scrambleKind,
          method: settings.method,
        }).then((saved) => setLastId(saved.id)),
      );
      nextScramble();
    },
    [sessionId, settings.scrambleKind, settings.method, nextScramble],
  );

  const timer = useTimer({
    options: { holdMs: settings.holdMs, inspection: settings.inspection, phases: settings.phases },
    sounds: settings.sounds,
    enabled: openId === null,
    onDone,
  });

  const last = list.at(-1) ?? null;
  const lastSolve = lastId !== null && last?.id === lastId ? last : null;

  const busy = isBusy(timer.state);

  const remove = (id: string) => {
    tellIfFails(deleteSolve(id));
    setOpenId(null);
    setUndo(id);
  };
  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timeout);
  }, [undo]);
  /** Brings back the solve that was just deleted. */
  const restore = () => {
    if (!undo) return;
    tellIfFails(restoreSolve(undo));
    setUndo(null);
  };

  return {
    settings,
    sessions,
    sessionId,
    list,
    timed,
    scramble,
    nextScramble,
    timer,
    busy,
    last,
    lastSolve,
    openId,
    setOpenId,
    undo,
    remove,
    restore,
  };
}
