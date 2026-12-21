/**
 * Patterns (M8.5): a list on the left and the picked pattern on the right, with one
 * Make it button. "2 to 4 cubes" shows pictures made of several cubes, where you also
 * pick which cube to make. The choice lives in the address (?p=, or ?m= and ?cube=).
 */
import { Radio, RadioGroup } from "../components/RadioGroup";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { MOSAICS, PATTERNS, mosaicPart, type Mosaic, type PatternEntry } from "@solvepath/algs";
import { applyMoves, formatAlg, parseAlg, solvedState } from "@solvepath/cube-core";
import { moveCount } from "@solvepath/solvers";
import { CubeThumb } from "../components/CubeThumb";
import { MosaicPicture } from "../components/MosaicPicture";
import { GuideLink } from "../guide/GuideLink";
import { faceColor } from "../solver/labels";

type Difficulty = "easy" | "medium" | "hard";

/** How hard a pattern is to make by hand, from how many moves it takes. */
function difficulty(moves: number): Difficulty {
  if (moves <= 8) return "easy";
  if (moves <= 15) return "medium";
  return "hard";
}

const keyOf = (p: PatternEntry) => p.id.slice("pattern.".length) as "superflip";
const mosaicKeyOf = (m: Mosaic) => m.id.slice("mosaic.".length) as "heart";
const movesOf = (p: PatternEntry) => moveCount(parseAlg(p.moves));
const FILTERS = ["all", "easy", "medium", "hard"] as const;

/** A row of buttons where one is picked. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; text: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <RadioGroup aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Radio
          key={o.id}
          checked={value === o.id}
          onPick={() => onChange(o.id)}
          className={`min-h-11 rounded-xl border-2 px-4 font-semibold ${
            value === o.id
              ? "border-accent-line bg-accent text-on-accent"
              : "border-line bg-raised hover:bg-border"
          }`}
        >
          {o.text}
        </Radio>
      ))}
    </RadioGroup>
  );
}

export function Patterns() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const detail = useRef<HTMLDivElement>(null);
  const many = params.has("m");
  const filter = (FILTERS as readonly string[]).includes(params.get("show") ?? "")
    ? (params.get("show") as (typeof FILTERS)[number])
    : "all";

  const set = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace: true });
  };
  // On a phone the picked pattern is above the list: bring it into view.
  const showDetail = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detail.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  const shown = PATTERNS.filter((p) => filter === "all" || difficulty(movesOf(p)) === filter);
  const pattern = PATTERNS.find((p) => keyOf(p) === params.get("p")) ?? shown[0] ?? PATTERNS[0]!;
  const mosaic = MOSAICS.find((m) => mosaicKeyOf(m) === params.get("m")) ?? MOSAICS[0]!;
  const cube = Math.min(Math.max(1, Number(params.get("cube")) || 1), mosaic.tiles.length);

  return (
    <section aria-labelledby="patterns-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="patterns-heading" className="sp-title">
          <GuideLink anchor="feature.patterns">{t("patterns.heading")}</GuideLink>
        </h1>
        <p className="text-muted">{many ? t("patterns.mosaics.intro") : t("patterns.intro")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segmented
          label={t("patterns.kind")}
          value={many ? "many" : "one"}
          options={[
            { id: "one", text: t("patterns.oneCube") },
            { id: "many", text: t("patterns.manyCubes") },
          ]}
          onChange={(id) =>
            set(
              id === "many"
                ? { m: mosaicKeyOf(mosaic), p: null, show: null }
                : { m: null, cube: null },
            )
          }
        />
        {!many && (
          <Segmented
            label={t("patterns.show")}
            value={filter}
            options={FILTERS.map((f) => ({
              id: f,
              text: f === "all" ? t("patterns.all") : t(`patterns.difficulty.${f}`),
            }))}
            onChange={(f) => set({ show: f === "all" ? null : f, p: null })}
          />
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div
          ref={detail}
          className="scroll-mt-20 lg:sticky lg:top-8 lg:col-start-2 lg:row-start-1 lg:self-start"
        >
          {many ? (
            <MosaicDetail mosaic={mosaic} cube={cube} onCube={(n) => set({ cube: String(n) })} />
          ) : (
            <PatternDetail pattern={pattern} />
          )}
        </div>

        {many ? (
          <ul
            aria-label={t("patterns.mosaics.list")}
            className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3 lg:col-start-1 lg:row-start-1 xl:grid-cols-4 2xl:grid-cols-5"
          >
            {MOSAICS.map((m) => {
              const name = t(`patterns.mosaics.names.${mosaicKeyOf(m)}`);
              const picked = m.id === mosaic.id;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      set({ m: mosaicKeyOf(m), cube: null });
                      showDetail();
                    }}
                    data-testid="mosaic-card"
                    className={`sp-card flex h-full w-full flex-col items-center gap-2 p-3 text-center ${
                      picked ? "sp-picked" : "hover:border-accent"
                    }`}
                  >
                    <MosaicPicture mosaic={m} className="h-20 max-w-full" />
                    <span className="font-semibold">{name}</span>
                    <span className="text-sm text-muted">
                      {t("patterns.mosaics.cubes", { count: m.tiles.length })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul
            aria-label={t("patterns.list")}
            className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3 md:grid-cols-4 lg:col-start-1 lg:row-start-1 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"
          >
            {shown.map((p) => {
              const name = t(`patterns.names.${keyOf(p)}`);
              const picked = p.id === pattern.id;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      set({ p: keyOf(p) });
                      showDetail();
                    }}
                    data-testid="pattern-card"
                    className={`sp-card flex h-full w-full flex-col items-center gap-1 p-3 text-center ${
                      picked ? "sp-picked" : "hover:border-accent"
                    }`}
                  >
                    <CubeThumb
                      state={applyMoves(solvedState(), parseAlg(p.moves))}

                      className="size-16"
                    />
                    <span className="text-sm font-semibold">{name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function PatternDetail({ pattern }: { pattern: PatternEntry }) {
  const { t } = useTranslation();
  const key = keyOf(pattern);
  const name = t(`patterns.names.${key}`);
  const moves = movesOf(pattern);
  return (
    <div className="sp-card flex flex-col gap-4 p-5" data-testid="pattern-detail">
      <div className="flex items-center gap-4 lg:flex-col lg:items-stretch">
        <CubeThumb
          state={applyMoves(solvedState(), parseAlg(pattern.moves))}
          label={t("patterns.picture", { name })}
          className="size-24 shrink-0 lg:size-48 lg:self-center"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-2xl font-bold">{name}</h2>
          <p className="text-sm text-muted">
            {t(`patterns.difficulty.${difficulty(moves)}`)} ·{" "}
            {t("patterns.moves", { count: moves })}
          </p>
        </div>
      </div>
      <div className="max-lg:hidden">
        <p className="text-sm font-semibold">{t("patterns.theMoves")}</p>
        <p className="mt-1 font-mono break-words">{formatAlg(parseAlg(pattern.moves))}</p>
      </div>
      <Link
        to={`/solve?pattern=${key}`}
        className="sp-btn-primary min-h-12 justify-center text-lg"
        aria-label={`${t("patterns.make")}: ${name}`}
      >
        {t("patterns.make")}
      </Link>
      <p className="text-sm text-muted">
        <a href={pattern.source} className="underline underline-offset-4" rel="noopener noreferrer">
          {t("patterns.from", { site: new URL(pattern.source).hostname })}
        </a>
      </p>
    </div>
  );
}

function MosaicDetail({
  mosaic,
  cube,
  onCube,
}: {
  mosaic: Mosaic;
  cube: number;
  onCube: (cube: number) => void;
}) {
  const { t } = useTranslation();
  const key = mosaicKeyOf(mosaic);
  const name = t(`patterns.mosaics.names.${key}`);
  const tile = mosaic.tiles[cube - 1]!;
  return (
    <div className="sp-card flex flex-col gap-4 p-5" data-testid="mosaic-detail">
      <div className="flex items-center gap-4 lg:flex-col lg:items-stretch">
        <MosaicPicture
          mosaic={mosaic}
          picked={cube}
          label={t("patterns.picture", { name })}
          className="w-24 shrink-0 lg:w-48 lg:self-center"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-2xl font-bold">
            <GuideLink anchor="patterns.mosaics">{name}</GuideLink>
          </h2>
          <p className="text-sm text-muted">
            {t("patterns.mosaics.cubes", { count: mosaic.tiles.length })}
          </p>
        </div>
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">{t("patterns.mosaics.which")}</legend>
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${mosaic.columns}, minmax(0, 1fr))` }}
        >
          {mosaic.tiles.map((_, i) => {
            const n = i + 1;
            const part = mosaicPart(mosaic, i);
            return (
              <label
                key={n}
                className={`sp-card flex min-h-11 cursor-pointer items-center gap-2 p-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${
                  cube === n ? "sp-picked" : "hover:border-accent"
                }`}
              >
                <input
                  type="radio"
                  name="mosaic-cube"
                  checked={cube === n}
                  onChange={() => onCube(n)}
                  className="sr-only"
                />
                <MosaicPicture
                  mosaic={{
                    ...mosaic,
                    columns: 1,
                    picture: [part.slice(0, 3), part.slice(3, 6), part.slice(6)],
                  }}

                  className="size-8 shrink-0"
                />
                <span className="font-semibold">{t("patterns.mosaics.cube", { n })}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <p className="text-sm">
        {t("patterns.mosaics.hold", {
          front: t(`colors.${faceColor(tile.front)}`),
          top: t(`colors.${faceColor(tile.top)}`),
        })}
      </p>
      <Link
        to={`/solve?mosaic=${key}&cube=${cube}`}
        className="sp-btn-primary min-h-12 justify-center text-lg"
        aria-label={`${t("patterns.make")}: ${t("patterns.mosaics.cubeOf", {
          name,
          cube,
          total: mosaic.tiles.length,
        })}`}
      >
        {t("patterns.make")}
      </Link>
      <p className="text-sm text-muted">{t("patterns.mosaics.ours")}</p>
    </div>
  );
}
