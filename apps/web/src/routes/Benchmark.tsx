import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { BenchmarkResult } from "@solvepath/solvers";
import { GuideLink } from "../guide/GuideLink";
import { freshSolver } from "../solver/client";

const CUBES = 50;
const button =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";
const cell = "border-b border-border px-2 py-1 text-left";

export function Benchmark() {
  const { t } = useTranslation();
  const [result, setResult] = useState<BenchmarkResult | null>(null);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const ms = (n: number) => t("benchmark.ms", { ms: n.toFixed(n < 10 ? 1 : 0) });

  const run = async () => {
    setRunning(true);
    setFailed(false);
    setCopied(false);
    // A fresh worker, so the table times are from a cold start.
    const { worker, remote } = freshSolver();
    try {
      setResult(await remote.benchmark({ count: CUBES }));
    } catch {
      setFailed(true);
    } finally {
      worker.terminate();
      setRunning(false);
    }
  };

  return (
    <section aria-labelledby="benchmark-heading" className="flex flex-col gap-6">
      <div>
        <h1 id="benchmark-heading" className="text-3xl font-bold">
          <GuideLink anchor="feature.benchmark">{t("benchmark.heading")}</GuideLink>
        </h1>
        <p className="mt-2 text-muted">{t("benchmark.intro")}</p>
      </div>
      <div>
        <button type="button" className={button} onClick={() => void run()} disabled={running}>
          {running ? t("benchmark.running") : t("benchmark.run")}
        </button>
      </div>
      {failed && (
        <p role="alert" className="text-danger">
          {t("solve.failed")}
        </p>
      )}
      {result && (
        <div className="flex flex-col gap-4" data-testid="benchmark-result">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold">{t("benchmark.tables")}</h2>
            <table className="mt-2 w-full text-sm">
              <tbody>
                <tr>
                  <th scope="row" className={cell}>
                    {t("benchmark.crossTable")}
                  </th>
                  <td className={cell}>{ms(result.warmUp.crossMs)}</td>
                </tr>
                <tr>
                  <th scope="row" className={cell}>
                    {t("benchmark.beginnerTable")}
                  </th>
                  <td className={cell}>{ms(result.warmUp.beginnerMs)}</td>
                </tr>
                <tr>
                  <th scope="row" className={cell}>
                    {t("benchmark.shortestTable")}
                  </th>
                  <td className={cell}>{ms(result.warmUp.shortestMs)}</td>
                </tr>
                <tr>
                  <th scope="row" className={cell}>
                    {t("benchmark.rouxTable")}
                  </th>
                  <td className={cell}>{ms(result.warmUp.rouxMs)}</td>
                </tr>
                <tr>
                  <th scope="row" className={cell}>
                    {t("benchmark.zzTable")}
                  </th>
                  <td className={cell}>{ms(result.warmUp.zzMs)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold">{t("benchmark.methods", { count: CUBES })}</h2>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr>
                  <th scope="col" className={cell}>
                    {t("benchmark.method")}
                  </th>
                  <th scope="col" className={cell}>
                    {t("benchmark.average")}
                  </th>
                  <th scope="col" className={cell}>
                    {t("benchmark.slowest")}
                  </th>
                  <th scope="col" className={cell}>
                    {t("benchmark.movesAverage")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.methods.map((m) => (
                  <tr key={m.method}>
                    <th scope="row" className={cell}>
                      {t(`methods.${m.method}.name`)}
                    </th>
                    <td className={cell}>{ms(m.averageMs)}</td>
                    <td className={cell}>{ms(m.slowestMs)}</td>
                    <td className={cell}>{m.averageMoves.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold">{t("benchmark.shortest")}</h2>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr>
                  <th scope="col" className={cell}>
                    {t("benchmark.searchTime")}
                  </th>
                  <th scope="col" className={cell}>
                    {t("benchmark.movesAverage")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.shortest.map((s) => (
                  <tr key={s.timeMs}>
                    <th scope="row" className={cell}>
                      {ms(s.timeMs)}
                    </th>
                    <td className={cell}>{s.averageMoves.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <button
              type="button"
              className="min-h-11 rounded-xl bg-raised px-4 font-semibold hover:bg-border"
              onClick={() =>
                void navigator.clipboard
                  .writeText(JSON.stringify(result, null, 1))
                  .then(() => setCopied(true))
              }
            >
              {copied ? t("benchmark.copied") : t("benchmark.copy")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
