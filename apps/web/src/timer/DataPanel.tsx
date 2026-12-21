/** Saving the times to a file, and loading them back (or from csTimer). */
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import { exportAll, importData } from "./data";

const button = "sp-btn";
const panel = "sp-card p-4";

export function DataPanel() {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const save = async () => {
    const data = await exportAll();
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `solvepath-times-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const load = async (picked: File) => {
    try {
      const summary = await importData(JSON.parse(await picked.text()) as unknown);
      setMessage(
        [
          t("timer.data.imported", { count: summary.solves }),
          summary.skipped > 0 ? t("timer.data.skipped", { count: summary.skipped }) : "",
        ]
          .join(" ")
          .trim(),
      );
    } catch {
      setMessage(t("timer.data.bad"));
    }
  };

  return (
    <div className={`${panel} flex flex-col gap-3`} data-testid="timer-data">
      <h2 className="text-lg font-semibold">
        <GuideLink anchor="timer.import-export">{t("timer.data.title")}</GuideLink>
      </h2>
      <p className="text-sm text-muted">{t("timer.data.help")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => void save()}>
          {t("timer.data.export")}
        </button>
        <button type="button" className={button} onClick={() => file.current?.click()}>
          {t("timer.data.import")}
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json,.txt"
          className="sr-only"
          tabIndex={-1}
          aria-label={t("timer.data.import")}
          data-testid="timer-import"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) void load(picked);
            e.target.value = "";
          }}
        />
      </div>
      {message && (
        <p role="status" data-testid="timer-data-message">
          {message}
        </p>
      )}
    </div>
  );
}
