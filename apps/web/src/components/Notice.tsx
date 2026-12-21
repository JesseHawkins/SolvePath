import { useTranslation } from "react-i18next";
import { useNotice } from "./notice";

/** Says that something failed, on top of whichever page is open, until it's closed. */
export function Notice() {
  const { t } = useTranslation();
  const failed = useNotice((s) => s.failed);
  return (
    <div role="alert" className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md">
      {failed && (
        <div className="sp-card flex items-center justify-between gap-3 bg-surface p-4">
          <p>{t("common.failed")}</p>
          <button
            type="button"
            className="sp-btn"
            onClick={() => useNotice.setState({ failed: false })}
          >
            {t("common.close")}
          </button>
        </div>
      )}
    </div>
  );
}
