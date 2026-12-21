import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * A window over the whole page. The browser's own `<dialog>` keeps the keyboard inside it
 * and gives the focus back when it closes. Escape closes it. The focus starts on the element
 * with `data-first-focus`, or else on the first one that can have it.
 */
export function Dialog({
  labelledBy,
  className,
  testId,
  onClose,
  children,
}: {
  labelledBy: string;
  className: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // React's own autoFocus comes too early: before the dialog is open.
    element?.querySelector<HTMLElement>("[data-first-focus]")?.focus();
    // Closing it (not only taking it away) is what gives the focus back.
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-auto border-0 p-4 text-text ${className}`}
      data-testid={testId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
