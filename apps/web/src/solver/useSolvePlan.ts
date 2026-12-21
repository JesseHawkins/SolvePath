/** The Solve page's logic, apart from how it looks. */
import { tellIfFails } from "../components/notice";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  applyMoves,
  formatAlg,
  invertMove,
  orientationOf,
  parseAlg,
  solvedState,
  type CubeState,
  type Move,
} from "@solvepath/cube-core";
import { makePlan, type GoalId, type SolvePlan } from "@solvepath/solvers";
import { createCubeStore } from "../cube3d/store";
import { isPracticeId, practiceMethod } from "../learn/names";
import { useLearnPrefs } from "../learn/prefs";
import { useSolveSettings } from "../settings/solveSettings";
import { askSolver, solver } from "./client";
import { arriveFromRescan, type RescanView } from "./arrival";
import { stageAt, stepsOf } from "./follow";
import { useRescanInbox } from "./rescanInbox";
import { matchesCube, useSavedCube } from "./savedCube";
import { stageMarks } from "./stageMarks";
import { whiteFace } from "./labels";

/** A plan being followed, and the cube it starts from. */
export interface Following {
  start: CubeState;
  /** Moves from solved to `start`. */
  startMoves: Move[];
  plan: SolvePlan;
}

function restoreFollow(goal: GoalId): Following | null {
  const f = useSavedCube.getState().follow;
  if (!f || f.plan.goal !== goal) return null;
  // The cube may have changed since, while making a pattern for example.
  const cube = applyMoves(solvedState(), parseAlg(useSavedCube.getState().moves));
  if (!matchesCube(f, cube)) return null;
  const startMoves = parseAlg(f.start);
  return { start: applyMoves(solvedState(), startMoves), startMoves, plan: f.plan };
}

/**
 * Everything behind the Solve page: the cube, the plan being followed and where you are in
 * it, rescans, and the keys. `goal` never changes while a page is open (Solve starts over).
 */
export function useSolvePlan(goal: GoalId) {
  const [params, setParams] = useSearchParams();
  // Back from a rescan: compare and update the saved cube first, so everything below
  // starts from the right place.
  const [rescan, setRescan] = useState<RescanView | null>(() => arriveFromRescan());
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(false);
  // The rescan's answer is shown now: done with it.
  useEffect(() => {
    if (rescan) useRescanInbox.getState().clear();
  }, [rescan]);
  const [store] = useState(() => {
    // A link like solve?setup=R%20U%20F' (from the Scan Lab) loads that cube.
    const linked = params.get("setup");
    const practiceId = params.get("practice");
    if (linked !== null) {
      try {
        if (practiceId && isPracticeId(practiceId)) {
          useSavedCube.getState().loadPractice(practiceId, linked);
        } else {
          useSavedCube.getState().loadScan(linked);
        }
      } catch {
        // Not moves we can read: keep the saved cube.
      }
    }
    return createCubeStore(applyMoves(solvedState(), parseAlg(useSavedCube.getState().moves)));
  });
  // The moves from solved at the last time the cube was set; turns since are the store's history.
  const base = useRef<Move[]>(parseAlg(useSavedCube.getState().moves));
  const fromScan = useSavedCube((s) => s.fromScan);
  const practice = useSavedCube((s) => s.practice);
  const method = useSolveSettings((s) => s.method);
  const setMethod = useSolveSettings((s) => s.setMethod);
  const cross = useSolveSettings((s) => s.cross);
  const setCross = useSolveSettings((s) => s.setCross);

  const [followingState, setFollowing] = useState<Following | null>(() => restoreFollow(goal));
  // A plan made for a different goal (another pattern, or solved) isn't used.
  const following = followingState?.plan.goal === goal ? followingState : null;
  const [cursor, setCursorState] = useState(() =>
    following ? (useSavedCube.getState().follow?.cursor ?? 0) : 0,
  );
  const [status, setStatus] = useState<"idle" | "solving" | "failed">("idle");
  const [scrambling, setScrambling] = useState(false);

  // Start the solver now, so its tables are ready by the time someone presses Solve.
  useEffect(() => void solver(), []);

  // The setup link has done its job: tidy it away, so a reload keeps later changes.
  useEffect(() => {
    if (params.get("setup") === null) return;
    const next = new URLSearchParams(params);
    next.delete("setup");
    next.delete("practice");
    setParams(next, { replace: true });
  }, [params, setParams]);

  // Remember every change to the cube.
  useEffect(
    () =>
      store.subscribe((now, before) => {
        if (now.history !== before.history) {
          useSavedCube.getState().setMoves([...base.current, ...now.history]);
        }
      }),
    [store],
  );

  /** Sets the cube to these moves from solved. */
  const setCube = (moves: Move[]) => {
    base.current = moves;
    store.getState().setState(applyMoves(solvedState(), moves));
    useSavedCube.getState().setMoves(moves);
  };
  const setCursor = (c: number) => {
    setCursorState(c);
    useSavedCube.getState().setCursor(c);
  };

  const steps = useMemo(() => (following ? stepsOf(following.plan) : []), [following]);
  const next = steps[cursor]?.move;
  // Mark the pieces the current step works on, for the whole step.
  const stageIndex = following ? stageAt(following.plan, cursor) : -1;
  const autoMarks = useMemo(
    () =>
      following && cursor < steps.length
        ? stageMarks(following.start, following.plan, stageIndex)
        : undefined,
    [following, stageIndex, cursor, steps.length],
  );

  /** Asks for a rescan: by camera, or typed in (both come back here). */
  const askRescan = (how: "scan" | "type") => {
    if (!following) return;
    const expected = [...following.startMoves, ...steps.slice(0, cursor).map((x) => x.move)];
    useRescanInbox.getState().ask(formatAlg(expected), `${location.pathname}${location.search}`);
    void navigate(how === "scan" ? "/scan?for=rescan" : "/scan/type?for=rescan");
  };

  // "Times done" on the algorithm pages: a stage counts when you reach its end (once per plan).
  const counted = useRef<{ plan: SolvePlan | null; done: Set<number> }>({
    plan: null,
    done: new Set(),
  });
  useEffect(() => {
    if (!following) return;
    const fresh = counted.current.plan !== following.plan;
    if (fresh) counted.current = { plan: following.plan, done: new Set() };
    // A pattern counts as made when you reach its end (for the Coach).
    const total = following.plan.stages.reduce((n, st) => n + st.moves.length, 0);
    if (following.plan.goal !== "solved" && cursor === total && total > 0) {
      if (!counted.current.done.has(-1) && !fresh) useLearnPrefs.getState().madePattern();
      counted.current.done.add(-1);
    }
    let end = 0;
    following.plan.stages.forEach((stage, i) => {
      end += stage.moves.length;
      if (cursor < end || stage.moves.length === 0 || counted.current.done.has(i)) return;
      counted.current.done.add(i);
      // Stages already done when the plan was loaded don't count.
      if (!fresh && cursor === end && stage.algIds.length > 0) {
        useLearnPrefs.getState().ran(stage.algIds);
      }
    });
  }, [following, cursor]);

  const forward = () => {
    if (!next) return;
    store.getState().doMoves([next]);
    setCursor(cursor + 1);
  };
  const back = () => {
    const last = steps[cursor - 1]?.move;
    if (!last) return;
    store.getState().doMoves([invertMove(last)]);
    setCursor(cursor - 1);
  };

  useEffect(() => {
    if (!following) return;
    const onKey = (e: KeyboardEvent) => {
      // The cube (marking by keyboard) or a row of choices already used this key.
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (checking || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        forward();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        back();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        askRescan("scan");
      } else if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        setChecking(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const doScramble = async () => {
    setScrambling(true);
    try {
      const { randomScrambleForEvent } = await import("cubing/scramble");
      setCube(parseAlg((await randomScrambleForEvent("333")).toString()));
    } finally {
      setScrambling(false);
    }
  };

  const doSolve = async () => {
    setStatus("solving");
    try {
      const start = store.getState().state;
      const cube = useSavedCube.getState().moves;
      const startMoves = parseAlg(cube);
      const use = (practice && practiceMethod(practice.id)) ?? method;
      const cfop = use === "cfop" || use === "cfop2";
      const plan = await askSolver((s) =>
        s.solve(start, {
          method: use,
          goal,
          startFace: cfop && cross === "any" ? "any" : whiteFace(),
          timeMs: 500,
        }),
      );
      // The cube changed while the solver was thinking: this plan is for the old one.
      if (useSavedCube.getState().moves !== cube) {
        setStatus("idle");
        return;
      }
      setFollowing({ start, startMoves, plan });
      setCursorState(0);
      useSavedCube.getState().setFollow({ start: formatAlg(startMoves), plan, cursor: 0 });
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  /** After a rescan found a mistake: forget the fix, and plan again from the real cube. */
  const replan = (realSetup: string) => {
    setRescan(null);
    stopFollowing();
    setCube(parseAlg(realSetup));
    void doSolve();
  };

  /** Walks through a practice position's setup moves, from a solved cube. */
  const followSetup = (setup: string) => {
    const moves = parseAlg(setup);
    setCube([]);
    const start = solvedState();
    const plan = makePlan(method, goal, orientationOf(start), [
      { kind: "hold", moves: [], algIds: [] },
      { kind: "setup", moves, algIds: [] },
    ]);
    setFollowing({ start, startMoves: [], plan });
    setCursorState(0);
    useSavedCube.getState().setFollow({ start: "", plan, cursor: 0 });
  };

  const stopFollowing = () => {
    setFollowing(null);
    setCursorState(0);
    useSavedCube.getState().setFollow(null);
  };

  /** A fresh cube for the drill being practiced. */
  const newDrillCube = (id: string) => {
    tellIfFails(
      askSolver((s) => s.drill(id)).then((made) => {
        if (!made) return;
        stopFollowing();
        useSavedCube.getState().loadPractice(id, made.setup);
        setCube(parseAlg(useSavedCube.getState().moves));
      }),
    );
  };

  /** Does every move up to here, one after the other. */
  const playTo = (end: number) => {
    store.getState().doMoves(steps.slice(cursor, end).map((s) => s.move));
    setCursor(end);
  };
  /** Goes straight to a place in the plan. */
  const jumpTo = (to: number) => {
    if (!following) return;
    setCube([...following.startMoves, ...steps.slice(0, to).map((x) => x.move)]);
    setCursor(to);
  };

  return {
    store,
    setCube,
    scrambling,
    doScramble,
    fromScan,
    practice,
    followSetup,
    newDrillCube,
    method,
    setMethod,
    cross,
    setCross,
    status,
    doSolve,
    following,
    cursor,
    next,
    autoMarks,
    forward,
    back,
    playTo,
    jumpTo,
    stopFollowing,
    rescan,
    setRescan,
    replan,
    askRescan,
    checking,
    setChecking,
  };
}
