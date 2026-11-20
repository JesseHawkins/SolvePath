/**
 * @solvepath/solvers
 *
 * Solvers for every method, stage detection, and pattern goals (PLAN.md 6).
 * Pure TypeScript, no DOM; the app runs it in a Web Worker.
 */
export * from "./plan";
export * from "./shortest";
export * from "./goals";
export * from "./progress";
export * from "./solve";
export * from "./benchmark";
export * from "./rescan";
export { mergeTurns } from "./tracker";
export { beginnerStages } from "./beginner";
export { cfopStages, type CfopOptions } from "./cfop";
export { setPreferredAlgs } from "./preferred";
export { rouxStages, rouxView, rouxStageDone } from "./roux";
export { zzStages, eoLineDone } from "./zz";
