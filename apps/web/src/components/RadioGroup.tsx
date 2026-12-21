import type { KeyboardEvent, ReactNode } from "react";

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** The arrow keys pick the next or last choice, like any radio buttons. */
function onKeyDown(e: KeyboardEvent<HTMLElement>) {
  const step = STEP[e.key];
  if (step === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
  const radios = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
  const at = radios.findIndex((r) => r === document.activeElement);
  if (at < 0) return;
  e.preventDefault();
  const to = radios[(at + step + radios.length) % radios.length]!;
  to.focus();
  to.click();
}

/** Holds `Radio`s, one of them picked. */
export function RadioGroup({
  className,
  children,
  ...name
}: {
  className: string;
  children: ReactNode;
} & ({ "aria-label": string } | { "aria-labelledby": string })) {
  return (
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus -- the picked radio takes the focus, not the group
    <div role="radiogroup" {...name} className={className} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

/** One choice. Tab goes to the picked one only; the arrow keys go to the others. */
export function Radio({
  checked,
  onPick,
  ...rest
}: {
  checked: boolean;
  onPick: () => void;
  className: string;
  children: ReactNode;
  "data-testid"?: string;
  "data-theme-id"?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      onClick={onPick}
      {...rest}
    />
  );
}
