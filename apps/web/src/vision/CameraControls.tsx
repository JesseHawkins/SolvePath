/** Camera controls shared by the scan pages: which camera to use, and turning it on. */
import { useTranslation } from "react-i18next";
import { GuideLink } from "../guide/GuideLink";
import type { CameraChoice, CameraInfo, CameraStatus } from "./camera";

const primaryButton =
  "min-h-11 rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-60";

export function CameraPicker({
  choice,
  cameras,
  onChoose,
}: {
  choice: CameraChoice;
  cameras: readonly CameraInfo[];
  onChoose: (choice: CameraChoice) => void;
}) {
  const { t } = useTranslation();
  return (
    <label className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4">
      <span className="font-semibold">
        <GuideLink anchor="settings.scan.camera">{t("scan.cameraChoice.label")}</GuideLink>
      </span>
      <select
        value={choice}
        onChange={(e) => onChoose(e.target.value as CameraChoice)}
        className="min-h-11 rounded-xl border border-border bg-raised px-2"
        data-testid="scan-camera"
      >
        <option value="front">{t("scan.cameraChoice.front")}</option>
        <option value="back">{t("scan.cameraChoice.back")}</option>
        {cameras.length > 2 &&
          cameras.map((c, i) => (
            <option key={c.deviceId} value={`device:${c.deviceId}`}>
              {c.label || t("scan.cameraChoice.numbered", { number: i + 1 })}
            </option>
          ))}
        {choice.startsWith("device:") &&
          !cameras.some((c) => `device:${c.deviceId}` === choice) && (
            <option value={choice}>{t("scan.cameraChoice.picked")}</option>
          )}
      </select>
    </label>
  );
}

export function CameraMessage({ status, onStart }: { status: CameraStatus; onStart: () => void }) {
  const { t } = useTranslation();
  if (status === "starting") return <p>{t("scan.camera.starting")}</p>;
  const problem = status === "denied" || status === "missing" || status === "error" ? status : null;
  return (
    <div className="flex flex-col items-center gap-3">
      {problem && <p className="text-danger">{t(`scan.camera.${problem}`)}</p>}
      <button type="button" className={primaryButton} onClick={onStart}>
        {t("scan.camera.start")}
      </button>
    </div>
  );
}
