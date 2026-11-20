/** Six pieces around a ring, one per side of the cube, each filled in with its color once read. */
export function ProgressRing({ colors, label }: { colors: readonly string[]; label: string }) {
  const r = 26;
  const gap = 0.08;
  const arc = (k: number) => {
    const a0 = (k / 6) * 2 * Math.PI - Math.PI / 2 + gap;
    const a1 = ((k + 1) / 6) * 2 * Math.PI - Math.PI / 2 - gap;
    const p = (a: number) => `${32 + r * Math.cos(a)} ${32 + r * Math.sin(a)}`;
    return `M ${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}`;
  };
  return (
    <svg
      viewBox="0 0 64 64"
      className="size-16 shrink-0"
      role="img"
      aria-label={label}
      data-testid="scan-ring"
      data-done={colors.length}
    >
      {Array.from({ length: 6 }, (_, k) => (
        <path
          key={k}
          d={arc(k)}
          fill="none"
          strokeWidth={9}
          strokeLinecap="round"
          className={colors[k] ? undefined : "stroke-border"}
          style={colors[k] ? { stroke: colors[k] } : undefined}
        />
      ))}
      <text
        x="32"
        y="37"
        textAnchor="middle"
        className="fill-text text-[15px] font-bold"
        aria-hidden="true"
      >
        {colors.length}/6
      </text>
    </svg>
  );
}
